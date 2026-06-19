import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Video, Mail, Lock, User, Image, AlignLeft, Loader2, AlertCircle, CheckCircle } from 'lucide-react';

const registerSchema = z
  .object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Please enter a valid email address'),
    bio: z.string().max(150, 'Bio cannot exceed 150 characters').optional(),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export default function Register() {
  const { register: signup } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      bio: '',
      password: '',
      confirmPassword: '',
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
    setIsSubmitting(true);

    const formData = new FormData();
    formData.append('name', data.name);
    formData.append('email', data.email);
    formData.append('password', data.password);
    formData.append('bio', data.bio || '');
    if (avatarFile) {
      formData.append('avatar', avatarFile);
    }

    const result = await signup(formData);
    setIsSubmitting(false);

    if (result.success) {
      navigate('/');
    } else {
      setError(result.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 relative">
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-accent-500/10 rounded-full blur-3xl -z-10 animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl -z-10 animate-pulse"></div>

      <div className="w-full max-w-lg glass-panel rounded-2xl p-8 shadow-2xl">
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 bg-gradient-to-tr from-accent-500 to-indigo-500 rounded-xl flex items-center justify-center shadow-lg shadow-accent-500/20 mb-3">
            <Video className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
            Create Account
          </h1>
          <p className="text-gray-400 text-sm mt-1">Join SBS Meeting to host high-quality calls</p>
        </div>

        {error && (
          <div className="mb-5 bg-red-950/40 border border-red-500/30 rounded-xl p-3 flex items-center gap-2 text-red-200 text-sm">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Profile Picture Uploader */}
          <div className="flex flex-col items-center gap-2 mb-4">
            <div className="relative group cursor-pointer">
              <div className="w-20 h-20 rounded-full border-2 border-accent-500/50 bg-dark-900 flex items-center justify-center overflow-hidden shadow-inner">
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Avatar preview" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-10 h-10 text-gray-500" />
                )}
              </div>
              <label
                htmlFor="avatar-upload"
                className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-xs font-semibold text-white"
              >
                Upload
              </label>
              <input
                id="avatar-upload"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>
            <span className="text-xs text-gray-400">Upload profile image (optional)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Name Input */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Name</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="text"
                  placeholder="John Doe"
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

            {/* Email Input */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="email"
                  placeholder="john@example.com"
                  {...register('email')}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl glass-input text-sm"
                />
              </div>
              {errors.email && (
                <p className="text-xs text-red-400 flex items-center gap-0.5 mt-0.5">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.email.message}
                </p>
              )}
            </div>
          </div>

          {/* Bio Input */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Bio (Short Description)</label>
            <div className="relative">
              <AlignLeft className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
              <textarea
                placeholder="Software developer / remote team lead..."
                {...register('bio')}
                rows="2"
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Password Input */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="password"
                  placeholder="••••••••"
                  {...register('password')}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl glass-input text-sm"
                />
              </div>
              {errors.password && (
                <p className="text-xs text-red-400 flex items-center gap-0.5 mt-0.5">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Confirm Password Input */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="password"
                  placeholder="••••••••"
                  {...register('confirmPassword')}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl glass-input text-sm"
                />
              </div>
              {errors.confirmPassword && (
                <p className="text-xs text-red-400 flex items-center gap-0.5 mt-0.5">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-gradient-to-r from-accent-600 to-accent-500 hover:from-accent-500 hover:to-accent-400 text-white font-medium rounded-xl shadow-lg shadow-accent-500/10 hover:shadow-accent-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:pointer-events-none mt-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Registering account...</span>
              </>
            ) : (
              <span>Create Account</span>
            )}
          </button>
        </form>

        <div className="text-center mt-5 text-sm text-gray-400">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-medium text-accent-500 hover:text-accent-400 hover:underline transition-colors"
          >
            Sign in here
          </Link>
        </div>
      </div>
    </div>
  );
}
