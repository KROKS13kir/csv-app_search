import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import FileUpload from './components/FileUpload';
import SearchBar from './components/SearchBar';
import DataTable from './components/DataTable';
import { getFileInfo, searchData, getData } from './services/api';

const AppContainer = styled.div`
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
  background-color: white;
  min-height: 100vh;
`;

const Header = styled.h1`
  text-align: center;
  color: #333;
  margin-bottom: 30px;
`;

const StatusCard = styled.div`
  background: #f8f9fa;
  border: 1px solid #dee2e6;
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 20px;
`;

const ErrorMessage = styled.div`
  background: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
  border-radius: 4px;
  padding: 10px;
  margin: 10px 0;
`;

const LoadingSpinner = styled.div`
  display: inline-block;
  width: 20px;
  height: 20px;
  border: 3px solid #f3f3f3;
  border-top: 3px solid #3498db;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  
  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
`;

function App() {
  const [fileInfo, setFileInfo] = useState(null);
  const [searchResults, setSearchResults] = useState(null);
  const [data, setData] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadFileInfo();
  }, []);

  const loadFileInfo = async () => {
    try {
      const info = await getFileInfo();
      setFileInfo(info);
      if (info.loaded) {
        loadData(1);
      }
    } catch (err) {
      console.error('Ошибка загрузки информации о файле:', err);
    }
  };

  const loadData = async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const response = await getData(page, 50);
      setData(response.data);
      setCurrentPage(response.page);
      setTotalPages(response.total_pages);
    } catch (err) {
      setError('Ошибка загрузки данных: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (file) => {
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch('/upload', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Ошибка загрузки файла');
      }
      
      const result = await response.json();
      setFileInfo({
        loaded: true,
        rows: result.rows,
        columns: result.columns
      });
      
      // Загружаем первые данные
      loadData(1);
    } catch (err) {
      setError('Ошибка загрузки файла: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (query) => {
    if (!query.trim()) {
      setSearchResults(null);
      // Загружаем исходные данные при очистке поиска
      if (fileInfo && fileInfo.loaded) {
        loadData(1);
      }
      return;
    }
    
    setLoading(true);
    setError(null);
    try {
      const results = await searchData(query);
      setSearchResults(results);
    } catch (err) {
      setError('Ошибка поиска: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (page) => {
    loadData(page);
  };

  return (
    <AppContainer>
      <Header>ПОИСК ПО CSV</Header>
      
      <FileUpload onFileUpload={handleFileUpload} loading={loading} />
      
      {error && <ErrorMessage>{error}</ErrorMessage>}
      
      {fileInfo && (
        <StatusCard>
          <h3>Информация о файле</h3>
          {fileInfo.loaded ? (
            <div>
              <p><strong>Строк:</strong> {fileInfo.rows.toLocaleString()}</p>
              <p><strong>Колонок:</strong> {fileInfo.columns.length}</p>
              <p><strong>Колонки:</strong> {fileInfo.columns.join(', ')}</p>
            </div>
          ) : (
            <p>Файл не загружен</p>
          )}
        </StatusCard>
      )}
      
      {fileInfo && fileInfo.loaded && (
        <>
          <SearchBar onSearch={handleSearch} loading={loading} />
          
          {searchResults && (
            <div>
              <h3>Результаты поиска</h3>
              <p>Найдено: {searchResults.total_found} результатов</p>
              <DataTable 
                data={searchResults.results} 
                columns={fileInfo.columns}
                loading={loading}
              />
            </div>
          )}
          
          {!searchResults && (
            <div>
              <h3>Данные</h3>
              <DataTable 
                data={data} 
                columns={fileInfo.columns}
                loading={loading}
                pagination={{
                  currentPage,
                  totalPages,
                  onPageChange: handlePageChange
                }}
              />
            </div>
          )}
        </>
      )}
    </AppContainer>
  );
}

export default App;
