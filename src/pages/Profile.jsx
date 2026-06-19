import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  User,
  Mail,
  AlignLeft,
  Loader2,
  AlertCircle,
  CheckCircle,
  ArrowLeft,
  Camera,
} from 'lucide-react';

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  bio: z.string().max(150, 'Bio cannot exceed 150 characters').optional(),
});

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      bio: user?.bio || '',
    },
  });

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const onSubmit = async (data) => {
    setError('');
    setSuccess('');
    setIsSubmitting(true);

    const formData = new FormData();
    formData.append('name', data.name);
    formData.append('bio', data.bio || '');
    if (avatarFile) {
      formData.append('avatar', avatarFile);
    }

    const result = await updateProfile(formData);
    setIsSubmitting(false);

    if (result.success) {
      setSuccess('Profile updated successfully!');
      setAvatarFile(null);
    } else {
      setError(result.message);
    }
  };

  return (
    <div className="min-h-screen p-6 md:p-10 max-w-2xl mx-auto space-y-6">
      {/* Back to dashboard */}
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors group"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        <span>Back to Dashboard</span>
      </Link>

      <div className="glass-panel rounded-2xl p-6 md:p-8 shadow-2xl">
        <div className="border-b border-gray-800 pb-4 mb-6">
          <h2 className="text-xl font-bold text-gray-200">Edit Profile</h2>
          <p className="text-sm text-gray-400">Update your public information and avatar picture.</p>
        </div>

        {error && (
          <div className="mb-5 bg-red-950/40 border border-red-500/30 rounded-xl p-3 flex items-center gap-2 text-red-200 text-sm">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-5 bg-green-950/40 border border-green-500/30 rounded-xl p-3 flex items-center gap-2 text-green-200 text-sm">
            <CheckCircle className="w-5 h-5 text-green-400 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Picture selection */}
          <div className="flex flex-col items-center gap-3">
            <div className="relative group cursor-pointer">
              <div className="w-24 h-24 rounded-full border-2 border-accent-500/50 bg-dark-900 flex items-center justify-center overflow-hidden shadow-inner">
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Avatar preview" className="w-full h-full object-cover" />
                ) : user?.avatar ? (
                  <img
                    src={user.avatar.startsWith('http') ? user.avatar : `http://localhost:5000${user.avatar}`}
                    alt={user.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-12 h-12 text-gray-500" />
                )}
              </div>
              <label
                htmlFor="avatar-edit"
                className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white"
              >
                <Camera className="w-5 h-5" />
              </label>
              <input
                id="avatar-edit"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>
            <span className="text-xs text-gray-400">Click avatar to select a new image</span>
          </div>

          {/* Email read-only */}
          <div className="space-y-1.5 opacity-60">
            <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="email"
                value={user?.email || ''}
                readOnly
                className="w-full pl-10 pr-3 py-2.5 rounded-xl glass-input text-sm select-none"
              />
            </div>
            <span className="text-xs text-gray-500">Email cannot be modified.</span>
          </div>

          {/* Name edit */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Display Name</label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                placeholder="Name"
                {...register('name')}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl glass-input text-sm"
              />
            </div>
            {errors.name && (
              <p className="text-xs text-red-400 flex items-center gap-0.5 mt-0.5">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Bio edit */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Bio</label>
            <div className="relative">
              <AlignLeft className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
              <textarea
                placeholder="Tell others about yourself..."
                {...register('bio')}
                rows="3"
                className="w-full pl-10 pr-3 py-2.5 rounded-xl glass-input text-sm resize-none"
              />
            </div>
            {errors.bio && (
              <p className="text-xs text-red-400 flex items-center gap-0.5 mt-0.5">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.bio.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-gradient-to-r from-accent-600 to-accent-500 hover:from-accent-500 hover:to-accent-400 text-white font-medium rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Saving changes...</span>
              </>
            ) : (
              <span>Save Changes</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
