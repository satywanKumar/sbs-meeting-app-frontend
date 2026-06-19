import React, { createContext, useContext, useState, useEffect } from 'react';
import API from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedUser = localStorage.getItem('sbs_meeting_user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch (err) {
        console.error('Failed to parse user session:', err);
        localStorage.removeItem('sbs_meeting_user');
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      const response = await API.post('/auth/login', { email, password });
      if (response.data?.success) {
        const userData = response.data.data;
        setUser(userData);
        localStorage.setItem('sbs_meeting_user', JSON.stringify(userData));
        return { success: true };
      }
      return { success: false, message: 'Invalid response from server' };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Login failed. Please check your credentials.',
      };
    }
  };

  const register = async (formData) => {
    try {
      const response = await API.post('/auth/register', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      if (response.data?.success) {
        const userData = response.data.data;
        setUser(userData);
        localStorage.setItem('sbs_meeting_user', JSON.stringify(userData));
        return { success: true };
      }
      return { success: false, message: 'Invalid response from server' };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Registration failed.',
      };
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('sbs_meeting_user');
  };

  const updateProfile = async (formData) => {
    try {
      const response = await API.put('/auth/profile', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      if (response.data?.success) {
        const userData = response.data.data;
        setUser(userData);
        localStorage.setItem('sbs_meeting_user', JSON.stringify(userData));
        return { success: true, data: userData };
      }
      return { success: false, message: 'Failed to parse response' };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Failed to update profile.',
      };
    }
  };

  const changePassword = async (oldPassword, newPassword) => {
    try {
      const response = await API.put('/auth/change-password', { oldPassword, newPassword });
      if (response.data?.success) {
        return { success: true, message: response.data.message };
      }
      return { success: false, message: 'Unexpected response' };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Failed to change password.',
      };
    }
  };

  const forgotPassword = async (email) => {
    try {
      const response = await API.post('/auth/forgot-password', { email });
      if (response.data?.success) {
        return { success: true, data: response.data.data };
      }
      return { success: false, message: 'Unexpected response' };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Failed to process request.',
      };
    }
  };

  const resetPassword = async (email, password) => {
    try {
      const response = await API.post('/auth/reset-password', { email, password });
      if (response.data?.success) {
        return { success: true, message: response.data.message };
      }
      return { success: false, message: 'Unexpected response' };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Failed to reset password.',
      };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        updateProfile,
        changePassword,
        forgotPassword,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
