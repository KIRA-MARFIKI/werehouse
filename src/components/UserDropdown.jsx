import { useState, useRef, useEffect } from 'react';
import { ChevronDownIcon, LogOutIcon } from './Icons';

export default function UserDropdown({ user, onLogout }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!user) return null;

  return (
    <div className="user-dropdown" ref={dropdownRef}>
      <button
        type="button"
        className="user-dropdown-trigger"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
      >
        <span className="role-tag">{user.role}</span>
        <span className="user-trigger-name">{user.name}</span>
        <ChevronDownIcon size={14} />
      </button>

      {isOpen && (
        <div className="user-dropdown-menu" role="menu">
          <div className="user-dropdown-header">
            <span className="user-dropdown-name">{user.name}</span>
            <span className="user-dropdown-meta">{user.role} ({user.id})</span>
            <span className="user-dropdown-meta">{user.email}</span>
          </div>
          <button
            type="button"
            role="menuitem"
            className="user-dropdown-logout"
            onClick={() => {
              onLogout();
              setIsOpen(false);
            }}
          >
            <LogOutIcon size={16} />
            <span>Keluar</span>
          </button>
        </div>
      )}
    </div>
  );
}
