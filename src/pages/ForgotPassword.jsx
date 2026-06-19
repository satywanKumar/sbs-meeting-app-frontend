import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Video, Mail, Lock, Key, Loader2, AlertCircle, CheckCircle } from 'lucide-react';

const emailSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

const resetSchema = z
  .object({
    code: z.string().min(6, 'Verification code must be 6 digits'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export default function ForgotPassword() {
  const { forgotPassword, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1 = Enter Email, 2 = Enter Code & Reset
  const [email, setEmail] = useState('');
  const [serverCode, setServerCode] = useState(''); // To help users test locally
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailForm = useForm({
    resolver: zodResolver(emailSchema),
  });

  const resetForm = useForm({
    resolver: zodResolver(resetSchema),
  });

  const onEmailSubmit = async (data) => {
    setError('');
    setIsSubmitting(true);
    const result = await forgotPassword(data.email);
    setIsSubmitting(false);

    if (result.success) {
      setEmail(data.email);
      // For easy sandbox testing, we fetch code from response data
      if (result.data?.code) {
        setServerCode(result.data.code);
      }
      setSuccess('Verification code generated. Please check console (printed here too).');
      setStep(2);
    } else {
      setError(result.message);
    }
  };

  const onResetSubmit = async (data) => {
    setError('');
    // Validate server code
    if (serverCode && data.code !== serverCode) {
      setError('Invalid verification code.');
      return;
    }

    setIsSubmitting(true);
    const result = await resetPassword(email, data.password);
    setIsSubmitting(false);

    if (result.success) {
      setSuccess('Password updated successfully! Redirecting...');
      setTimeout(() => {
        navigate('/login');
      }, 2000);
    } else {
      setError(result.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative">
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-accent-500/10 rounded-full blur-3xl -z-10 animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl -z-10 animate-pulse"></div>

      <div className="w-full max-w-md glass-panel rounded-2xl p-8 shadow-2xl">
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 bg-gradient-to-tr from-accent-500 to-indigo-500 rounded-xl flex items-center justify-center shadow-lg shadow-accent-500/20 mb-3">
            <Video className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
            Reset Password
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            {step === 1 ? 'Enter your email to receive a code' : 'Set your new password'}
          </p>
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

        {step === 1 ? (
          <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <input
                  type="email"
                  placeholder="you@example.com"
                  {...emailForm.register('email')}
                  className="w-full pl-11 pr-4 py-3 rounded-xl glass-input text-sm"
                />
              </div>
              {emailForm.formState.errors.email && (
                <p className="text-xs text-red-400 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {emailForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-gradient-to-r from-accent-600 to-accent-500 hover:from-accent-500 hover:to-accent-400 text-white font-medium rounded-xl shadow-lg shadow-accent-500/10 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Send Reset Code'}
            </button>
          </form>
        ) : (
          <form onSubmit={resetForm.handleSubmit(onResetSubmit)} className="space-y-4">
            {serverCode && (
              <div className="bg-indigo-950/40 border border-indigo-500/30 rounded-xl p-3 text-xs text-indigo-200 leading-relaxed">
                <strong>Sandbox Testing:</strong> The mock code generated is:{' '}
                <span className="font-mono text-sm text-accent-400 font-bold bg-dark-950 px-2 py-0.5 rounded border border-accent-500/20">
                  {serverCode}
                </span>
              </div>
            )}

            {/* Code Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Verification Code</label>
              <div className="relative">
                <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <input
                  type="text"
                  placeholder="123456"
                  {...resetForm.register('code')}
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl glass-input text-sm"
                />
              </div>
              {resetForm.formState.errors.code && (
                <p className="text-xs text-red-400 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {resetForm.formState.errors.code.message}
                </p>
              )}
            </div>

            {/* New Password */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">New Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <input
                  type="password"
                  placeholder="••••••••"
                  {...resetForm.register('password')}
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl glass-input text-sm"
                />
              </div>
              {resetForm.formState.errors.password && (
                <p className="text-xs text-red-400 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {resetForm.formState.errors.password.message}
                </p>
              )}
            </div>

            {/* Confirm Password */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">Confirm New Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <input
                  type="password"
                  placeholder="••••••••"
                  {...resetForm.register('confirmPassword')}
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl glass-input text-sm"
                />
              </div>
              {resetForm.formState.errors.confirmPassword && (
                <p className="text-xs text-red-400 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {resetForm.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-gradient-to-r from-accent-600 to-accent-500 hover:from-accent-500 hover:to-accent-400 text-white font-medium rounded-xl shadow-lg shadow-accent-500/10 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-2"
            >
              {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Reset Password'}
            </button>
          </form>
        )}

        <div className="text-center mt-6 text-sm text-gray-400">
          Back to{' '}
          <Link
            to="/login"
            className="font-medium text-accent-500 hover:text-accent-400 hover:underline transition-colors"
          >
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
