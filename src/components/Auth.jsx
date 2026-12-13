import { useState, useEffect, useRef, useCallback } from 'react';
import { API_BASE, setAuthToken } from '../store/db';
import BrandWordmark from './BrandWordmark';
import { CloseIcon } from './Icons';

const LOGIN_ROLES = [
  { value: 'Kepala Dapur', label: 'Kepala Dapur' },
  { value: 'Akuntansi', label: 'Akuntansi' },
  { value: 'Pengawas Gizi', label: 'Pengawas Gizi' },
  { value: 'Admin Gudang', label: 'Admin Gudang' },
  { value: 'Asisten Lapangan', label: 'Asisten Lapangan' },
  { value: 'user', label: 'User' },
];

const REGISTER_ROLES = [
  { value: 'Akuntansi', label: 'Akuntansi' },
  { value: 'Pengawas Gizi', label: 'Pengawas Gizi' },
  { value: 'Admin Gudang', label: 'Admin Gudang' },
  { value: 'Asisten Lapangan', label: 'Asisten Lapangan' },
  { value: 'user', label: 'User' },
];

const INITIAL_FORM = {
  email: '',
  password: '',
  confirmPassword: '',
  name: '',
  role: 'user',
};

export default function Auth({ onLogin, isOpen, setIsOpen }) {
  const [isRegister, setIsRegister] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // PIN gate state (React memory only, never localStorage)
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [registerToken, setRegisterToken] = useState(null);

  // Post-registration assigned User ID confirmation popup
  const [registeredUser, setRegisteredUser] = useState(null);
  const [copiedId, setCopiedId] = useState(false);

  // 2-step login state: Step 2 User ID verification popup
  const [idModalOpen, setIdModalOpen] = useState(false);
  const [loginChallengeToken, setLoginChallengeToken] = useState(null);
  const [loginUserIdInput, setLoginUserIdInput] = useState('');
  const [loginIdError, setLoginIdError] = useState('');
  const [verifyingId, setVerifyingId] = useState(false);

  // Step 3 animated checkmark success popup
  const [successUser, setSuccessUser] = useState(null);

  const pinInputRef = useRef(null);
  const loginIdInputRef = useRef(null);
  const successTimerRef = useRef(null);
  const loginCompletedRef = useRef(false);

  const clearSuccessTimer = useCallback(() => {
    if (successTimerRef.current) {
      clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
  }, []);

  const resetAllState = useCallback(() => {
    clearSuccessTimer();
    loginCompletedRef.current = false;
    setIsRegister(false);
    setFormData(INITIAL_FORM);
    setError('');
    setSubmitting(false);
    setPinModalOpen(false);
    setPinInput('');
    setPinError('');
    setVerifyingPin(false);
    setRegisterToken(null);
    setRegisteredUser(null);
    setCopiedId(false);
    setIdModalOpen(false);
    setLoginChallengeToken(null);
    setLoginUserIdInput('');
    setLoginIdError('');
    setVerifyingId(false);
    setSuccessUser(null);
  }, [clearSuccessTimer]);

  const closeAuthModal = useCallback(() => {
    resetAllState();
    setIsOpen(false);
  }, [resetAllState, setIsOpen]);

  const completeVerifiedLogin = useCallback((userData) => {
    if (loginCompletedRef.current) return;
    loginCompletedRef.current = true;
    clearSuccessTimer();
    onLogin(userData);
    resetAllState();
    setIsOpen(false);
  }, [clearSuccessTimer, onLogin, resetAllState, setIsOpen]);

  const closePinModal = useCallback(() => {
    if (verifyingPin) return;
    setPinModalOpen(false);
    setPinInput('');
    setPinError('');
  }, [verifyingPin]);

  const closeIdModal = useCallback(() => {
    if (verifyingId) return;
    setIdModalOpen(false);
    setLoginChallengeToken(null);
    setLoginUserIdInput('');
    setLoginIdError('');
  }, [verifyingId]);

  useEffect(() => {
    return () => clearSuccessTimer();
  }, [clearSuccessTimer]);

  useEffect(() => {
    if (pinModalOpen) {
      pinInputRef.current?.focus();
    }
  }, [pinModalOpen]);

  useEffect(() => {
    if (idModalOpen) {
      loginIdInputRef.current?.focus();
    }
  }, [idModalOpen]);

  useEffect(() => {
    if (!successUser) return undefined;
    clearSuccessTimer();
    successTimerRef.current = setTimeout(() => {
      completeVerifiedLogin(successUser);
    }, 1400);
    return () => clearSuccessTimer();
  }, [successUser, clearSuccessTimer, completeVerifiedLogin]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (successUser) {
        completeVerifiedLogin(successUser);
      } else if (idModalOpen) {
        closeIdModal();
      } else if (pinModalOpen) {
        closePinModal();
      } else if (registeredUser) {
        setRegisteredUser(null);
        setCopiedId(false);
        setIsRegister(false);
      } else if (!submitting) {
        closeAuthModal();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [
    isOpen,
    successUser,
    idModalOpen,
    pinModalOpen,
    registeredUser,
    submitting,
    completeVerifiedLogin,
    closeIdModal,
    closePinModal,
    closeAuthModal,
  ]);

  const handleOpenRegisterGate = () => {
    setError('');
    setPinInput('');
    setPinError('');
    setPinModalOpen(true);
  };

  const handleSwitchToLogin = () => {
    setIsRegister(false);
    setRegisterToken(null);
    setError('');
  };

  const handleVerifyPin = async (e) => {
    e.preventDefault();
    setPinError('');

    if (!pinInput) {
      setPinError('PIN salah');
      return;
    }

    setVerifyingPin(true);
    try {
      const response = await fetch(`${API_BASE}/auth/verify-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ pin: pinInput }),
      });
      const result = await response.json();

      if (response.ok && result.valid && result.registerToken) {
        setRegisterToken(result.registerToken);
        setPinModalOpen(false);
        setPinInput('');
        setPinError('');
        setError('');
        setIsRegister(true);
        setFormData((prev) => ({
          ...prev,
          role: prev.role === 'Kepala Dapur' ? 'user' : prev.role,
        }));
      } else {
        setPinError(result.error || result.message || 'PIN salah');
      }
    } catch {
      setPinError('PIN salah');
    } finally {
      setVerifyingPin(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isRegister) {
      if (!registerToken) {
        setIsRegister(false);
        setPinModalOpen(true);
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setError('Password tidak cocok.');
        return;
      }
      if (formData.password.length < 6) {
        setError('Password minimal 6 karakter.');
        return;
      }

      setSubmitting(true);
      try {
        const response = await fetch(`${API_BASE}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            name: formData.name,
            email: formData.email,
            password: formData.password,
            role: formData.role,
            registerToken,
          }),
        });
        const result = await response.json();
        const createdUser = result.user || result.data;

        if (response.ok && createdUser?.id) {
          setRegisterToken(null);
          setIsRegister(false);
          setCopiedId(false);
          setRegisteredUser(createdUser);
          setFormData({
            ...INITIAL_FORM,
            email: createdUser.email,
            role: createdUser.role,
          });
        } else {
          setError(result.error || result.message || 'Registrasi gagal.');
        }
      } catch {
        setError('Terjadi kesalahan koneksi ke server.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Step 1 Login: Role + Email + Password -> Login challenge token
    setSubmitting(true);
    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          role: formData.role,
          email: formData.email,
          password: formData.password,
        }),
      });
      const result = await response.json();

      if (response.ok && result.requiresUserId && result.loginChallengeToken) {
        setLoginChallengeToken(result.loginChallengeToken);
        setLoginUserIdInput('');
        setLoginIdError('');
        setIdModalOpen(true);
      } else {
        setError(result.error || result.message || 'Role, email, atau password salah');
      }
    } catch {
      setError('Terjadi kesalahan koneksi ke server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyLoginId = async (e) => {
    e.preventDefault();
    setLoginIdError('');

    if (!loginUserIdInput.trim()) {
      setLoginIdError('ID User salah');
      return;
    }

    setVerifyingId(true);
    try {
      const response = await fetch(`${API_BASE}/auth/verify-id`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          loginChallengeToken,
          userId: loginUserIdInput.trim(),
        }),
      });
      const result = await response.json();
      const verifiedUser = result.user || result.data;

      if (response.ok && result.token && verifiedUser) {
        setAuthToken(result.token);
        setIdModalOpen(false);
        setLoginChallengeToken(null);
        setLoginUserIdInput('');
        setLoginIdError('');
        loginCompletedRef.current = false;
        setSuccessUser(verifiedUser);
      } else {
        setLoginIdError(result.error || result.message || 'ID User salah');
      }
    } catch {
      setLoginIdError('Terjadi kesalahan koneksi ke server.');
    } finally {
      setVerifyingId(false);
    }
  };

  const handleCopyGeneratedId = async () => {
    if (!registeredUser?.id) return;
    try {
      await navigator.clipboard.writeText(registeredUser.id);
      setCopiedId(true);
    } catch {
      const helper = document.createElement('textarea');
      helper.value = registeredUser.id;
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      try {
        document.execCommand('copy');
        setCopiedId(true);
      } finally {
        document.body.removeChild(helper);
      }
    }
  };

  const handleContinueToLogin = () => {
    setRegisteredUser(null);
    setCopiedId(false);
    setIsRegister(false);
    setError('');
  };

  if (!isOpen) {
    return null;
  }

  const roleOptions = isRegister ? REGISTER_ROLES : LOGIN_ROLES;

  return (
    <>
      <div
        className="modal-overlay"
        onClick={() => {
          if (!submitting && !pinModalOpen && !idModalOpen && !registeredUser && !successUser) {
            closeAuthModal();
          }
        }}
      >
        <div
          className="modal-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header">
            <div>
              <div className="auth-brand-row">
                <BrandWordmark />
              </div>
              <h2 id="auth-modal-title" className="modal-title">
                {isRegister ? 'Daftar Akun' : 'Masuk Akun'}
              </h2>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={closeAuthModal}
              disabled={submitting}
              aria-label="Tutup dialog akun"
            >
              <CloseIcon size={18} />
            </button>
          </div>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <div className="form-group">
                <label className="form-label" htmlFor="auth-name">
                  Nama Lengkap
                </label>
                <input
                  id="auth-name"
                  className="form-input"
                  type="text"
                  placeholder="Nama lengkap"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="auth-role">
                Role
              </label>
              <select
                id="auth-role"
                className="form-input"
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              >
                {roleOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auth-email">
                Email
              </label>
              <input
                id="auth-email"
                className="form-input"
                type="email"
                placeholder="nama@perusahaan.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auth-password">
                Password
              </label>
              <input
                id="auth-password"
                className="form-input"
                type="password"
                placeholder="Minimal 6 karakter"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
              />
            </div>

            {isRegister && (
              <div className="form-group">
                <label className="form-label" htmlFor="auth-confirm-password">
                  Konfirmasi Password
                </label>
                <input
                  id="auth-confirm-password"
                  className="form-input"
                  type="password"
                  placeholder="Ulangi password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  required
                />
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Memproses...' : isRegister ? 'Daftar' : 'Masuk'}
            </button>
          </form>

          <div className="auth-footer">
            <p>
              {isRegister ? 'Sudah punya akun? ' : 'Belum punya akun? '}
              <button
                type="button"
                className="auth-link-btn"
                onClick={isRegister ? handleSwitchToLogin : handleOpenRegisterGate}
              >
                {isRegister ? 'Masuk' : 'Daftar'}
              </button>
            </p>
          </div>
        </div>
      </div>

      {/* Minimalist Register PIN Gate Popup */}
      {pinModalOpen && (
        <div className="modal-overlay modal-overlay-top" onClick={closePinModal}>
          <div
            className="modal-card pin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pin-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <form className="auth-form" onSubmit={handleVerifyPin}>
              <label id="pin-modal-title" htmlFor="kepala-dapur-pin" className="modal-title">
                Masukkan PIN Kepala Dapur
              </label>

              <input
                ref={pinInputRef}
                id="kepala-dapur-pin"
                className="form-input"
                type="password"
                autoComplete="off"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (pinError) setPinError('');
                }}
                disabled={verifyingPin}
              />

              {pinError && (
                <p className="pin-error-text" role="alert">
                  {pinError}
                </p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closePinModal}
                  disabled={verifyingPin}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={verifyingPin}
                >
                  {verifyingPin ? 'Memproses...' : 'Lanjut'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Post-Registration Auto-Generated User ID Modal */}
      {registeredUser && (
        <div className="modal-overlay modal-overlay-top">
          <div
            className="modal-card pin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reg-success-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 id="reg-success-title" className="modal-title">
                Registrasi Berhasil
              </h2>
              <p className="modal-subtitle">
                Simpan ID User Anda untuk verifikasi saat login.
              </p>
            </div>

            <div className="generated-id-box">
              <span className="detail-label">ID User Anda</span>
              <strong className="generated-id-value tabular-nums">{registeredUser.id}</strong>
              {copiedId && (
                <span className="copy-feedback" role="status">
                  ID berhasil disalin
                </span>
              )}
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCopyGeneratedId}
              >
                Salin ID
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleContinueToLogin}
              >
                Lanjut Login
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 2 Login: User ID Verification Popup */}
      {idModalOpen && (
        <div className="modal-overlay modal-overlay-top" onClick={closeIdModal}>
          <div
            className="modal-card pin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-id-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <form className="auth-form" onSubmit={handleVerifyLoginId}>
              <label id="login-id-modal-title" htmlFor="login-verify-user-id" className="modal-title">
                Masukkan ID User
              </label>

              <input
                ref={loginIdInputRef}
                id="login-verify-user-id"
                className="form-input"
                type="text"
                autoComplete="off"
                placeholder="Contoh: ADM-482910"
                value={loginUserIdInput}
                onChange={(e) => {
                  setLoginUserIdInput(e.target.value);
                  if (loginIdError) setLoginIdError('');
                }}
                disabled={verifyingId}
              />

              {loginIdError && (
                <p className="pin-error-text" role="alert">
                  {loginIdError}
                </p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeIdModal}
                  disabled={verifyingId}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={verifyingId}
                >
                  {verifyingId ? 'Memproses...' : 'Masuk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Step 3 Login: Single-Play Animated Checkmark Success Popup */}
      {successUser && (
        <div
          className="modal-overlay modal-overlay-top"
          onClick={() => completeVerifiedLogin(successUser)}
        >
          <div
            className="modal-card success-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-success-title"
            onClick={(e) => e.stopPropagation()}
          >
            <svg
              className="success-check-svg"
              width="64"
              height="64"
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
            >
              <circle
                className="success-check-circle"
                cx="32"
                cy="32"
                r="26"
                strokeWidth="3"
              />
              <path
                className="success-check-path"
                d="M20 33.5L28.5 42L44.5 24"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <h2 id="login-success-title" className="modal-title">
              Login berhasil
            </h2>
            <p className="modal-subtitle">
              {successUser.name} ({successUser.role})
            </p>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => completeVerifiedLogin(successUser)}
            >
              Lanjutkan
            </button>
          </div>
        </div>
      )}
    </>
  );
}
