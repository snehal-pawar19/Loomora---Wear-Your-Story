import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mail } from 'lucide-react';
import { useShop } from '../context/ShopContext.jsx';
import api, { getApiError } from '../services/api.js';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useShop();

  const [registering, setRegistering] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errs = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (registering && (name.trim().length < 2 || name.trim().length > 80)) {
      errs.name = 'Name must be between 2 and 80 characters';
    }
    if (!email.trim()) {
      errs.email = 'Email is required';
    } else if (email.trim().length > 254 || !emailRegex.test(email.trim())) {
      errs.email = 'Enter a valid email address';
    }
    if (!password) {
      errs.password = 'Password is required';
    } else if (registering && password.length < 8) {
      errs.password = 'Password must be at least 8 characters';
    } else if (registering && new TextEncoder().encode(password).length > 72) {
      errs.password = 'Password must be no more than 72 bytes';
    }
    setErrors(errs);
    setFormError('');
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const endpoint = registering ? '/auth/register' : '/auth/login';
      const payload = registering
        ? { name: name.trim(), email: email.trim(), password }
        : { email: email.trim(), password };
      const { data } = await api.post(endpoint, payload);
      await login({ ...data.user, token: data.token }, registering);
      navigate(location.state?.from || '/');
    } catch (error) {
      setFormError(getApiError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h2>{registering ? 'Create Your Account' : 'Welcome Back'}</h2>
        <p className="auth-sub">
          {registering ? 'Create an account to save your wishlist and orders.' : 'Sign in to access your wishlist, orders, and more.'}
        </p>

        <form onSubmit={handleSubmit}>
          {registering && (
            <div className="form-group">
              <label className="form-label" htmlFor="name">Full Name</label>
              <input
                id="name"
                type="text"
                className={`form-input ${errors.name ? 'error' : ''}`}
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Your name"
                autoComplete="name"
                required
                maxLength={80}
              />
              {errors.name && <p className="form-error">{errors.name}</p>}
            </div>
          )}
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              className={`form-input ${errors.email ? 'error' : ''}`}
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
              maxLength={254}
            />
            {errors.email && <p className="form-error">{errors.email}</p>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <div className="password-wrap">
              <input
                id="password"
                type={show ? 'text' : 'password'}
                className={`form-input ${errors.password ? 'error' : ''}`}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={registering ? 'At least 8 characters' : 'Your password'}
                autoComplete={registering ? 'new-password' : 'current-password'}
                required
                minLength={registering ? 8 : 1}
                maxLength={registering ? 72 : 128}
              />
              <span
                className="password-toggle"
                onClick={() => setShow(s => !s)}
                role="button"
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff size={16}/> : <Eye size={16}/>}
              </span>
            </div>
            {errors.password && <p className="form-error">{errors.password}</p>}
          </div>

          {formError && <p className="form-error">{formError}</p>}
          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={submitting}
            style={{padding:'14px'}}
          >
            {submitting ? 'Please wait...' : registering ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div className="form-divider"><span>or</span></div>

        <button
          type="button"
          className="btn btn-outline btn-full"
          onClick={() => {
            setRegistering((current) => !current);
            setErrors({});
            setFormError('');
          }}
        >
          <Mail size={16}/> {registering ? 'Sign In Instead' : 'Create an Account'}
        </button>

        <p style={{textAlign:'center',fontSize:13,color:'var(--color-muted)',marginTop:'1.5rem'}}>
          New to Loomora?{' '}
          <Link to="/products" style={{color:'var(--color-accent)',fontWeight:500}}>
            Shop now
          </Link>
        </p>
      </div>
    </div>
  );
}
