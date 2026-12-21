import React from 'react';
import { Link } from 'react-router-dom';
import { Leaf, Mail, Phone, MapPin } from 'lucide-react';
import { apiUrl } from '../api/client.js';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <Link className="brand" to="/">
            <span className="logo">
              <Leaf />
            </span>
            foodbridge
          </Link>
          <p>
            Annadanam made simple on campus. Connecting Indian college hostel messes with verified
            NGOs, shelters, and volunteers to turn untouched surplus into warm meals.
          </p>
        </div>

        <div>
          <h4>Platform</h4>
          <ul>
            <li>
              <Link to="/listings">Mess Board</Link>
            </li>
            <li>
              <Link to="/map">Campus Map</Link>
            </li>
            <li>
              <Link to="/predict">ML Predictor</Link>
            </li>
            <li>
              <Link to="/about">About &amp; FAQ</Link>
            </li>
          </ul>
        </div>

        <div>
          <h4>Get Involved</h4>
          <ul>
            <li>
              <Link to="/register">Join as Mess / NGO</Link>
            </li>
            <li>
              <Link to="/donate">Share Surplus Food</Link>
            </li>
            <li>
              <Link to="/dashboard">Partner Dashboard</Link>
            </li>
            <li>
              <Link to="/login">Sign in</Link>
            </li>
          </ul>
        </div>

        <div>
          <h4>Campus Helpdesk</h4>
          <ul className="footer-contact">
            <li>
              <Mail size={14} /> hello@foodbridge.campus
            </li>
            <li>
              <Phone size={14} /> +91 98480 00108
            </li>
            <li>
              <MapPin size={14} /> Hyderabad, Telangana
            </li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <span>&copy; {new Date().getFullYear()} FoodBridge. Annadanam · Zero campus waste.</span>
        <div className="footer-legal">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <a href={apiUrl('/health')} target="_blank" rel="noreferrer">
            API Status
          </a>
        </div>
      </div>
    </footer>
  );
}
