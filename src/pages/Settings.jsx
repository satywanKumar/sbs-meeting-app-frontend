import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Lock,
  Loader2,
  AlertCircle,
  CheckCircle,
  ArrowLeft,
  ShieldAlert,
} from 'lucide-react';

const securitySchema = z
  .object({
    oldPassword: z.string().min(6, 'Password must be at least 6 characters'),
    newPassword: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

export default function Settings() {
  const { changePassword } = useAuth();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(securitySchema),
    defaultValues: {
      oldPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (data) => {
    setError('');
    setSuccess('');
    setIsSubmitting(true);

    const result = await changePassword(data.oldPassword, data.newPassword);
    setIsSubmitting(false);

    if (result.success) {
      setSuccess('Password changed successfully!');
      reset();
    } else {
      setError(result.message);
    }
  };

  return (
    <div className="min-h-screen p-6 md:p-10 max-w-2xl mx-auto space-y-6">
      {/* Back link */}
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors group"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        <span>Back to Dashboard</span>
      </Link>

      <div className="glass-panel rounded-2xl p-6 md:p-8 shadow-2xl">
        <div className="border-b border-gray-800 pb-4 mb-6 flex items-center gap-3">
          <ShieldAlert className="w-6 h-6 text-accent-400" />
          <div>
            <h2 className="text-xl font-bold text-gray-200">Security Settings</h2>
            <p className="text-sm text-gray-400">Update your account login password.</p>
          </div>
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

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* Old Password */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Current Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="password"
                placeholder="••••••••"
                {...register('oldPassword')}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl glass-input text-sm"
              />
            </div>
            {errors.oldPassword && (
              <p className="text-xs text-red-400 flex items-center gap-0.5 mt-0.5">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.oldPassword.message}
              </p>
            )}
          </div>

          {/* New Password */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">New Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="password"
                placeholder="••••••••"
                {...register('newPassword')}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl glass-input text-sm"
              />
            </div>
            {errors.newPassword && (
              <p className="text-xs text-red-400 flex items-center gap-0.5 mt-0.5">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.newPassword.message}
              </p>
            )}
          </div>

          {/* Confirm New Password */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Confirm New Password</label>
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

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-gradient-to-r from-accent-600 to-accent-500 hover:from-accent-500 hover:to-accent-400 text-white font-medium rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 mt-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Saving settings...</span>
              </>
            ) : (
              <span>Update Password</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
