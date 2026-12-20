import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Leaf, Menu, X, ChevronDown, LayoutDashboard, Plus, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  const closeAll = () => {
    setMobileOpen(false);
    setMenuOpen(false);
  };

  useEffect(() => {
    const onDocClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const initials = (user?.orgName || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <div className="saffron-strip" aria-hidden="true" />
      <header className="site-header">
        <Link className="brand" to="/" onClick={closeAll}>
          <span className="logo">
            <Leaf />
          </span>
          <span>
            foodbridge
            <small className="brand-sub">Campus Mess Rescue</small>
          </span>
        </Link>

        <button
          type="button"
          className="nav-toggle"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>

        <nav className={mobileOpen ? 'open' : ''} aria-label="Primary navigation">
          <NavLink to="/listings" onClick={closeAll}>
            Mess Board
          </NavLink>
          <NavLink to="/map" onClick={closeAll}>
            Map
          </NavLink>
          <NavLink to="/predict" onClick={closeAll}>
            ML Predictor
          </NavLink>
          <NavLink to="/about" onClick={closeAll}>
            About &amp; FAQ
          </NavLink>

          {user ? (
            <div className="user-menu" ref={dropdownRef}>
              <button
                type="button"
                className="user-trigger"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                <span className="avatar-chip">{initials}</span>
                <span className="user-label">
                  {user.orgName}
                  <small>{user.role === 'donor' ? 'Mess' : 'NGO'}</small>
                </span>
                <ChevronDown size={14} />
              </button>

              {menuOpen && (
                <div className="user-dropdown" role="menu">
                  <Link to="/dashboard" role="menuitem" onClick={closeAll}>
                    <LayoutDashboard size={15} /> Dashboard
                  </Link>
                  {user.role === 'donor' && (
                    <Link to="/donate" role="menuitem" onClick={closeAll}>
                      <Plus size={15} /> Share surplus food
                    </Link>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    className="dropdown-danger"
                    onClick={() => {
                      logout();
                      closeAll();
                      navigate('/');
                    }}
                  >
                    <LogOut size={15} /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="nav-auth">
              <NavLink to="/login" onClick={closeAll}>
                Sign in
              </NavLink>
              <Link className="btn small" to="/register" onClick={closeAll}>
                Join Campus
              </Link>
            </div>
          )}
        </nav>
      </header>
    </>
  );
}
