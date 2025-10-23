import React, { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import styled from 'styled-components';

const DropzoneContainer = styled.div`
  border: 2px dashed #ccc;
  border-radius: 8px;
  padding: 40px;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.3s ease;
  background-color: ${props => props.isDragActive ? '#f0f8ff' : 'white'};
  border-color: ${props => props.isDragActive ? '#007bff' : '#ccc'};
  
  &:hover {
    border-color: #007bff;
  }
`;

const UploadText = styled.p`
  margin: 0;
  color: #666;
  font-size: 16px;
`;

const LoadingContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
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

function FileUpload({ onFileUpload, loading }) {
  const onDrop = useCallback((acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      onFileUpload(acceptedFiles[0]);
    }
  }, [onFileUpload]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.ms-excel': ['.csv']
    },
    multiple: false,
    disabled: loading
  });

  return (
    <DropzoneContainer {...getRootProps()} isDragActive={isDragActive}>
      <input {...getInputProps()} />
      {loading ? (
        <LoadingContainer>
          <LoadingSpinner />
          <UploadText>Загрузка файла...</UploadText>
        </LoadingContainer>
      ) : (
        <div>
          <UploadText>
            {isDragActive
              ? 'Отпустите файл здесь...'
              : 'Перетащите CSV файл сюда или нажмите для выбора файла'
            }
          </UploadText>
          <UploadText style={{ fontSize: '14px', marginTop: '10px' }}>
            Поддерживаются файлы до 10MB
          </UploadText>
        </div>
      )}
    </DropzoneContainer>
  );
}

export default FileUpload;
