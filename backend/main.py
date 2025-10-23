from fastapi import FastAPI, File, UploadFile, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
import pandas as pd
import os
import sqlite3
from typing import List, Optional, Dict, Any
import json
from datetime import datetime
import asyncio
import aiofiles

app = FastAPI(title="CSV Search App", version="1.0.0")

# CORS middleware для работы с frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Глобальные переменные для хранения данных
current_data = None
db_path = "/app/data/csv_data.db"

def init_database():
    """Инициализация SQLite базы данных"""
    import os
    global db_path
    
    # Создаем директорию если не существует
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS csv_data (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                row_data TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        conn.commit()
        conn.close()
        print(f"Database initialized at {db_path}")
    except Exception as e:
        print(f"Error initializing database: {e}")
        # Fallback to in-memory database
        db_path = ":memory:"
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS csv_data (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                row_data TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        conn.commit()
        conn.close()
        print("Using in-memory database as fallback")

def clear_database():
    """Очистка базы данных"""
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        cursor.execute('DELETE FROM csv_data')
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"Error clearing database: {e}")

def save_to_database(df: pd.DataFrame):
    """Сохранение DataFrame в SQLite базу данных"""
    try:
        clear_database()
        conn = sqlite3.connect(db_path)
        
        for _, row in df.iterrows():
            row_data = json.dumps(row.to_dict())
            conn.execute('INSERT INTO csv_data (row_data) VALUES (?)', (row_data,))
        
        conn.commit()
        conn.close()
        print(f"Saved {len(df)} rows to database")
    except Exception as e:
        print(f"Error saving to database: {e}")
        raise

def search_in_database(search_term: str, limit: int = 100) -> List[Dict]:
    """Поиск в базе данных"""
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Получаем все данные и ищем в Python для лучшей поддержки Unicode
        cursor.execute('SELECT row_data FROM csv_data')
        all_rows = cursor.fetchall()
        
        results = []
        search_term_lower = search_term.lower()
        
        for row in all_rows:
            try:
                data = json.loads(row[0])
                # Ищем в значениях всех полей
                found = False
                for value in data.values():
                    if isinstance(value, str) and search_term_lower in str(value).lower():
                        found = True
                        break
                
                if found:
                    results.append(data)
                    if len(results) >= limit:
                        break
                        
            except json.JSONDecodeError:
                continue
        
        conn.close()
        return results
    except Exception as e:
        print(f"Error searching database: {e}")
        return []

# Подключение статических файлов React
app.mount("/static", StaticFiles(directory="frontend/build/static"), name="static")

@app.on_event("startup")
async def startup_event():
    """Инициализация при запуске"""
    init_database()

@app.get("/")
async def root():
    """Главная страница - возвращает HTML интерфейс"""
    from fastapi.responses import FileResponse
    return FileResponse("frontend/build/index.html")

@app.post("/upload")
async def upload_csv(file: UploadFile = File(...)):
    """Загрузка CSV файла"""
    try:
        # Проверка типа файла
        if not file.filename.endswith('.csv'):
            raise HTTPException(status_code=400, detail="Файл должен быть в формате CSV")
        
        # Чтение файла
        contents = await file.read()
        
        # Сохранение временного файла
        temp_path = f"temp_{file.filename}"
        async with aiofiles.open(temp_path, 'wb') as f:
            await f.write(contents)
        
        # Загрузка в pandas с правильной кодировкой
        global current_data
        try:
            # Пробуем UTF-8
            current_data = pd.read_csv(temp_path, encoding='utf-8')
        except UnicodeDecodeError:
            try:
                # Пробуем Windows-1251 (CP1251)
                current_data = pd.read_csv(temp_path, encoding='cp1251')
            except UnicodeDecodeError:
                # Пробуем latin-1 как fallback
                current_data = pd.read_csv(temp_path, encoding='latin-1')
        
        # Сохранение в базу данных
        save_to_database(current_data)
        
        # Удаление временного файла
        os.remove(temp_path)
        
        return {
            "message": "Файл успешно загружен",
            "rows": len(current_data),
            "columns": list(current_data.columns)
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка при загрузке файла: {str(e)}")

@app.get("/search")
async def search_csv(
    q: str = Query(..., description="Поисковый запрос"),
    limit: int = Query(100, description="Максимальное количество результатов")
):
    """Поиск по CSV данным"""
    if current_data is None:
        raise HTTPException(status_code=400, detail="Сначала загрузите CSV файл")
    
    try:
        results = search_in_database(q, limit)
        return {
            "query": q,
            "results": results,
            "total_found": len(results)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка при поиске: {str(e)}")

@app.get("/data")
async def get_data(
    page: int = Query(1, description="Номер страницы"),
    page_size: int = Query(50, description="Размер страницы")
):
    """Получение данных с пагинацией"""
    if current_data is None:
        raise HTTPException(status_code=400, detail="Сначала загрузите CSV файл")
    
    try:
        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        
        # Получение данных из базы с пагинацией
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        cursor.execute('''
            SELECT row_data FROM csv_data 
            LIMIT ? OFFSET ?
        ''', (page_size, start_idx))
        
        results = []
        for row in cursor.fetchall():
            try:
                data = json.loads(row[0])
                results.append(data)
            except json.JSONDecodeError:
                continue
        
        # Подсчет общего количества записей
        cursor.execute('SELECT COUNT(*) FROM csv_data')
        total_count = cursor.fetchone()[0]
        
        conn.close()
        
        return {
            "data": results,
            "page": page,
            "page_size": page_size,
            "total_count": total_count,
            "total_pages": (total_count + page_size - 1) // page_size
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка при получении данных: {str(e)}")

@app.get("/info")
async def get_info():
    """Получение информации о загруженном файле"""
    if current_data is None:
        return {"loaded": False}
    
    return {
        "loaded": True,
        "rows": len(current_data),
        "columns": list(current_data.columns),
        "column_types": current_data.dtypes.to_dict()
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
