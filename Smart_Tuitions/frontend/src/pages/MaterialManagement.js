import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import './MaterialManagement.css';

const MaterialManagement = () => {
  const navigate = useNavigate();
  const [materials, setMaterials] = useState([]);
  const [materialForm, setMaterialForm] = useState({ 
    title: '', 
    subject: '', 
    class_name: '', 
    description: '', 
    content: '' 
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);

  const loadData = async () => {
    try {
      setDataLoading(true);
      console.log('Loading material management data...');
      
      const mats = await api.get('/tutor/materials/');
      const payload = mats.data;
      const materialsArray = Array.isArray(payload) ? payload : (payload?.materials || []);
      setMaterials(materialsArray);
    } catch (e) {
      console.error('Failed to load materials', e);
      setMaterials([]);
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const user = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; }
  }, []);

  const handleMaterialChange = (e) => {
    const { name, value } = e.target;
    setMaterialForm(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    setSelectedFile(e.target.files[0] || null);
  };

  const uploadMaterial = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      if (!user.id) {
        alert('Please log in again');
        window.location.href = '/login';
        return;
      }

      if (editingMaterial) {
        // Update existing material (no file upload for updates)
        const materialData = {
          ...materialForm,
          tutor: user.id
        };
        await api.put(`/tutor/materials/${editingMaterial.id}/`, materialData);
        alert('Material updated successfully');
        setEditingMaterial(null);
      } else {
        // Create new material with file upload
        const formData = new FormData();
        formData.append('title', materialForm.title);
        formData.append('subject', materialForm.subject);
        formData.append('content', materialForm.content || '');
        
        if (selectedFile) {
          formData.append('file', selectedFile);
        }
        
        await api.post('/tutor/materials/upload/', formData);
        alert('Material uploaded successfully');
      }
      
      setMaterialForm({ title: '', subject: '', class_name: '', description: '', content: '' });
      setSelectedFile(null);
      await loadData();
    } catch (e) {
      console.error(e);
      alert('Failed to create/update material: ' + (e.response?.data?.error || e.message));
    } finally {
      setLoading(false);
    }
  };

  const editMaterial = (material) => {
    setEditingMaterial(material);
    setSelectedFile(null); // Clear file selection when editing
    setMaterialForm({
      title: material.title,
      subject: material.subject,
      class_name: material.class_name,
      description: material.description || '',
      content: material.content || ''
    });
  };

  const cancelEdit = () => {
    setEditingMaterial(null);
    setSelectedFile(null);
    setMaterialForm({ title: '', subject: '', class_name: '', description: '', content: '' });
  };

  const deleteMaterial = async (materialId) => {
    if (!window.confirm('Are you sure you want to delete this material?')) {
      return;
    }
    
    setLoading(true);
    try {
      await api.delete(`/tutor/materials/${materialId}/`);
      await loadData();
      alert('Material deleted successfully');
    } catch (e) {
      console.error(e);
      alert('Failed to delete material');
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="material-management-page">
      <div className="page-header">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => navigate('/teacher-functions')}
              className="back-btn"
            >
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Functions
            </button>
            <button
              onClick={() => window.location.href = '/'}
              className="home-btn"
            >
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              Home
            </button>
          </div>
        </div>
        <h1>Study Material Management</h1>
        <p>Create, organize, and manage study materials for your students.</p>
      </div>

      <div className="management-grid">
        <section className="management-card">
          <h2>{editingMaterial ? 'Edit Study Material' : 'Create New Material'}</h2>
          <form onSubmit={uploadMaterial} className="material-form">
            <div className="form-group">
              <label>Title *</label>
              <input 
                name="title" 
                placeholder="Enter material title" 
                value={materialForm.title} 
                onChange={handleMaterialChange} 
                required 
              />
            </div>
            
            <div className="form-row">
              <div className="form-group">
                <label>Subject *</label>
                <input 
                  name="subject" 
                  placeholder="e.g., Mathematics" 
                  value={materialForm.subject} 
                  onChange={handleMaterialChange} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Class *</label>
                <input 
                  name="class_name" 
                  placeholder="e.g., Class 10" 
                  value={materialForm.class_name} 
                  onChange={handleMaterialChange} 
                  required 
                />
              </div>
            </div>
            
            <div className="form-group">
              <label>Description</label>
              <textarea 
                name="description" 
                placeholder="Brief description of the material (optional)" 
                value={materialForm.description || ''} 
                onChange={handleMaterialChange} 
                rows={3}
              />
            </div>
            
            <div className="form-group">
              <label>Upload File (Optional)</label>
              <input 
                type="file" 
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt"
                onChange={handleFileChange}
                className="file-input"
              />
              {selectedFile && (
                <div className="file-info">
                  <span className="file-name">📎 {selectedFile.name}</span>
                  <span className="file-size">({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)</span>
                </div>
              )}
            </div>
            
            
            <div className="form-actions">
              <button 
                className="btn-primary" 
                type="submit" 
                disabled={loading || !materialForm.title || !materialForm.subject || !materialForm.class_name}
              >
                {loading ? (editingMaterial ? 'Updating...' : 'Creating...') : (editingMaterial ? 'Update Material' : 'Create Material')}
              </button>
              {editingMaterial && (
                <button type="button" className="btn-secondary" onClick={cancelEdit}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="management-card">
          <h2>Study Materials ({materials.length})</h2>
          {dataLoading ? (
            <div className="loading-state">
              <div className="loading-spinner"></div>
              <p>Loading materials...</p>
            </div>
          ) : materials.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📚</div>
              <p>No materials created yet</p>
              <p className="empty-subtitle">Create your first study material to get started</p>
            </div>
          ) : (
            <div className="materials-list">
              {materials.map(m => (
                <div key={m.id} className="material-item">
                  <div className="material-header">
                    <div className="material-icon">
                      📚
                    </div>
                    <div className="material-info">
                      <h3 className="material-title">{m.title}</h3>
                      <div className="material-meta">
                        <span className="material-subject">{m.subject}</span>
                        <span className="material-class">{m.class_name}</span>
                        <span className="material-date">
                          {new Date(m.uploaded_at).toLocaleDateString()}
                        </span>
                      </div>
                      {m.description && (
                        <p className="material-description">{m.description}</p>
                      )}
                      {m.content && (
                        <div className="material-content">
                          <div className="content-preview">
                            <strong>Content Preview:</strong>
                            <p>{m.content.length > 200 ? m.content.substring(0, 200) + '...' : m.content}</p>
                          </div>
                        </div>
                      )}
                      {m.ai_summary && (
                        <div className="ai-summary">
                          <div className="ai-summary-header">
                            <span className="ai-icon">🤖</span>
                            <span className="ai-label">AI Summary</span>
                            {m.summary_generated_at && (
                              <span className="summary-date">
                                Generated: {new Date(m.summary_generated_at).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                          <p className="ai-summary-text">{m.ai_summary}</p>
                        </div>
                      )}
                    </div>
                    <div className="material-actions">
                      <button 
                        onClick={() => editMaterial(m)}
                        className="btn-edit"
                        title="Edit material"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        Edit
                      </button>
                      <button 
                        onClick={() => deleteMaterial(m.id)}
                        className="btn-delete"
                        title="Delete material"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default MaterialManagement;
