import React, { useEffect, useRef, useState } from 'react';
import { Link, Routes, Route, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Leaf, Plus, Upload } from 'lucide-react';
import { io } from 'socket.io-client';
import { API_BASE, apiUrl, get, post, patch, del, resolveMediaUrl, uploadImage } from './api/client.js';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider, useToast } from './context/ToastContext.jsx';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';
import PushAlertButton from './components/PushAlertButton.jsx';
import ListingCard from './components/ListingCard.jsx';
import FilterBar from './components/FilterBar.jsx';
import ImpactStats from './components/ImpactStats.jsx';
import ConfirmModal from './components/ConfirmModal.jsx';
import EmptyState from './components/EmptyState.jsx';
import SkeletonCard from './components/SkeletonCard.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import StatusBadge from './components/StatusBadge.jsx';
import GoogleSignInButton from './components/GoogleSignInButton.jsx';
import { PickupMap, LocationPickerMap, AllListingsMap } from './components/PickupMap.jsx';
import {
  categories,
  foodTypes,
  mealSlots,
  tags,
  units,
  statusTabs,
  weekDays,
  mealImagePresets,
} from './utils/constants.js';
import { formatCategory, formatDate, formatTag, toLocalDateTimeInput } from './utils/format.js';

const PAGE_TITLES = {
  '/': 'FoodBridge — College Mess Surplus Rescue',
  '/listings': 'Mess Board | FoodBridge',
  '/map': 'Campus Map | FoodBridge',
  '/predict': 'ML Surplus Predictor | FoodBridge',
  '/about': 'About & FAQ | FoodBridge',
  '/donate': 'Share Surplus Food | FoodBridge',
  '/dashboard': 'Dashboard | FoodBridge',
  '/login': 'Sign in | FoodBridge',
  '/register': 'Join Campus | FoodBridge',
  '/forgot-password': 'Forgot Password | FoodBridge',
  '/reset-password': 'Reset Password | FoodBridge',
  '/verify-email': 'Verify Email | FoodBridge',
  '/privacy': 'Privacy Policy | FoodBridge',
  '/terms': 'Terms of Use | FoodBridge',
};

function DocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = PAGE_TITLES[pathname] || 'FoodBridge — College Mess Surplus Rescue';
  }, [pathname]);
  return null;
}

function createAuthedSocket() {
  return io(API_BASE || undefined, { withCredentials: true, transports: ['websocket', 'polling'] });
}

function SocketNotifier() {
  const { user } = useAuth();
  const toast = useToast();

  useEffect(() => {
    if (!user) return undefined;
    const socket = createAuthedSocket();
    if (!socket) return undefined;
    socket.on('chat:notification', ({ senderName, text }) => {
      toast(`${senderName}: ${text}`);
    });
    return () => socket.disconnect();
  }, [user?._id, user?.id, toast]);

  return null;
}

const DEFAULT_FILTERS = {
  search: '',
  city: '',
  foodType: '',
  mealSlot: '',
  category: '',
  sort: 'expiry',
  expiringSoon: false,
};

function Home() {
  const [stats, setStats] = useState({});
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    get('/stats').then(setStats).catch(() => {});
    get('/listings?limit=3')
      .then((res) => setItems(res.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <section className="hero-split">
        <div className="hero-copy">
          <div className="eyebrow">
            <Leaf size={16} /> ANNADANAM · COLLEGE MESS TO COMMUNITY
          </div>
          <h1>
            Leftover at the mess.
            <br />
            <em>A meal tonight.</em>
          </h1>
          <p>
            Helping Indian college hostel messes share untouched dal, rice, rotis, and tiffins with
            nearby NGOs, shelters, and volunteers — with live pickup chat and verified handoff.
          </p>
          <div className="actions">
            <Link className="btn" to="/listings">
              Explore mess meals <ArrowRight size={17} />
            </Link>
            <Link className="btn secondary" to="/predict">
              Estimate leftovers
            </Link>
          </div>
          <div className="hero-art">
            <span>Veg & Non-Veg marks</span>
            <span>Live NGO chat</span>
            <span>6-char pickup code</span>
          </div>
        </div>
        <div className="hero-photo-wrap">
          <img
            className="hero-photo"
            src="/images/hero-mess.jpg"
            alt="Fresh Indian hostel mess meal trays with dal, rice, chapati, and sambar"
          />
          <div className="hero-float">
            <div>
              <b>{stats.estimatedMealsSaved || 0}+</b>
              <span>Meals rescued across campus</span>
            </div>
          </div>
        </div>
      </section>

      <ImpactStats stats={stats} />

      <section className="section">
        <div className="eyebrow">HOW IT WORKS</div>
        <h2>From hostel counter to community table</h2>
        <div className="steps-grid">
          <div className="step-card">
            <span className="step-num">1</span>
            <h3>Mess posts untouched surplus</h3>
            <p>
              After breakfast, lunch, snacks, or dinner, the mess lists quantity, meal photo, veg
              or non-veg mark, and pickup window in under a minute.
            </p>
          </div>
          <div className="step-card">
            <span className="step-num">2</span>
            <h3>NGO claims & chats live</h3>
            <p>
              Verified NGOs claim food atomically and coordinate arrival times directly through
              real-time Socket.io pickup messaging.
            </p>
          </div>
          <div className="step-card">
            <span className="step-num">3</span>
            <h3>Pickup code verifies handoff</h3>
            <p>
              Each claim generates a private 6-character code. The mess confirms it at the back gate
              and updates campus impact totals instantly.
            </p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-title">
          <div>
            <div className="eyebrow">FRESHLY SHARED</div>
            <h2>On the mess board today</h2>
          </div>
          <Link className="textlink" to="/listings">
            See all meals <ArrowRight size={16} />
          </Link>
        </div>
        {loading ? (
          <div className="grid">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : items.length ? (
          <div className="grid">
            {items.map((listing) => (
              <ListingCard key={listing._id} listing={listing} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No listings posted yet"
            description="Check back soon or join as a hostel mess to share untouched meals."
          />
        )}
      </section>

      <section className="cta-banner">
        <div>
          <div className="eyebrow">SMART MESS PLANNING</div>
          <h2>Prevent waste before it happens.</h2>
          <p>
            Use our Mess Surplus Estimator to check expected leftovers for pappu, rasam, sambar,
            rice, and chapati based on hostel headcount and day of the week.
          </p>
        </div>
        <Link className="btn" to="/predict">
          Open Estimator <ArrowRight size={16} />
        </Link>
      </section>
    </>
  );
}

function Listings() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), limit: '9', sort: filters.sort });
    if (filters.search.trim()) params.set('search', filters.search.trim());
    if (filters.city.trim()) params.set('city', filters.city.trim());
    if (filters.foodType) params.set('foodType', filters.foodType);
    if (filters.mealSlot) params.set('mealSlot', filters.mealSlot);
    if (filters.category) params.set('category', filters.category);
    if (filters.expiringSoon) params.set('expiringSoon', 'true');

    setLoading(true);
    get(`/listings?${params.toString()}`)
      .then((res) => setData(res))
      .catch(() => setData({ items: [], total: 0, page: 1, pages: 1 }))
      .finally(() => setLoading(false));
  }, [filters, page]);

  function updateFilters(patchValues) {
    setFilters((prev) => ({ ...prev, ...patchValues }));
    setPage(1);
  }

  function resetFilters() {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  }

  return (
    <section className="section page">
      <div className="eyebrow">COMMUNITY FOOD BOARD</div>
      <h1>Good food, shared.</h1>
      <p className="sub">Find surplus food shared by local businesses, ready for pickup.</p>

      <FilterBar filters={filters} onChange={updateFilters} onReset={resetFilters} />

      {loading ? (
        <div className="grid">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : data.items.length ? (
        <>
          <div className="grid">
            {data.items.map((listing) => (
              <ListingCard key={listing._id} listing={listing} />
            ))}
          </div>
          {data.pages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn secondary small"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span>
                Page {data.page} of {data.pages} ({data.total} total)
              </span>
              <button
                type="button"
                className="btn secondary small"
                disabled={page >= data.pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          title="No matching listings"
          description="Try broadening your filters or clearing the search term."
        >
          <button type="button" className="btn secondary small" onClick={resetFilters}>
            Reset filters
          </button>
        </EmptyState>
      )}
    </section>
  );
}

function Detail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pickupCode, setPickupCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  useEffect(() => {
    setLoading(true);
    get(`/listings/${id}`)
      .then((res) => setListing(res.listing))
      .catch(() => setListing(null))
      .finally(() => setLoading(false));
  }, [id, user?._id]);

  if (loading) {
    return (
      <section className="section page detail">
        <div className="skeleton" />
      </section>
    );
  }

  if (!listing) {
    return (
      <section className="section page detail">
        <EmptyState
          title="Listing not found"
          description="This listing may have been removed or the link is invalid."
        >
          <Link to="/listings" className="btn secondary small">
            Back to listings
          </Link>
        </EmptyState>
      </section>
    );
  }

  const userId = String(user?._id || user?.id || '');
  const donorId = String(listing.donor?._id || listing.donor || '');
  const claimedById = String(listing.claimedBy?._id || listing.claimedBy || '');
  const isOwner = Boolean(userId && userId === donorId);
  const isClaimer = Boolean(userId && userId === claimedById);
  const isExpired = new Date(listing.expiresAt) <= new Date();

  async function runAction(fn, message) {
    setBusy(true);
    try {
      const res = await fn();
      setListing(res.listing);
      setPickupCode('');
      setConfirmAction(null);
      toast(message);
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleComplete(e) {
    e.preventDefault();
    await runAction(
      () => post(`/listings/${id}/complete`, { pickupCode }),
      'Handoff confirmed — thank you for rescuing this food!',
    );
  }

  return (
    <section className="section page detail">
      <Link to="/listings" className="textlink">
        ← All listings
      </Link>

      <div className="detail-header">
        <div className="eyebrow">
          {listing.city} · {formatCategory(listing.category)}
        </div>
        <StatusBadge status={listing.status} />
      </div>

      <h1>{listing.title}</h1>
      <p className="sub">{listing.description}</p>
      <img
        className="detail-photo"
        src={resolveMediaUrl(listing.imageUrl)}
        alt={listing.title}
      />

      {(listing.dietaryTags?.length > 0 || listing.allergens?.length > 0) && (
        <div className="tags">
          {listing.dietaryTags?.map((tag) => (
            <span className="tag" key={tag}>
              {formatTag(tag)}
            </span>
          ))}
          {listing.allergens?.map((allergen) => (
            <span className="tag allergen" key={allergen}>
              Contains {allergen}
            </span>
          ))}
        </div>
      )}

      <div className="card info">
        <div className="info-grid">
          <div className="info-item">
            <small>Volume</small>
            <span>
              <b>{listing.estimatedMeals}</b> estimated meals ({listing.quantity} {listing.unit})
            </span>
          </div>
          <div className="info-item">
            <small>Shared by</small>
            <span>{listing.donor?.orgName || 'Local partner'}</span>
          </div>
          <div className="info-item">
            <small>Pickup location</small>
            <span>
              {listing.pickupLocation}, {listing.city}
            </span>
          </div>
          <div className="info-item">
            <small>Pickup window</small>
            <span>
              {formatDate(listing.pickupWindowStart)} – {formatDate(listing.pickupWindowEnd)}
            </span>
          </div>
          <div className="info-item">
            <small>Best before</small>
            <span>{formatDate(listing.expiresAt)}</span>
          </div>
          {listing.claimedBy && (
            <div className="info-item">
              <small>Claimed by</small>
              <span>{listing.claimedBy.orgName || 'Recipient organization'}</span>
            </div>
          )}
        </div>

        {listing.notes && (
          <div className="info-item">
            <small>Pickup notes</small>
            <span>{listing.notes}</span>
          </div>
        )}

        {listing.pickupCode && (
          <div className="code-box">
            <div className="eyebrow">PRIVATE PICKUP CODE</div>
            <div className="code">{listing.pickupCode}</div>
            <span>
              {isClaimer
                ? 'Share this code with the donor when collecting your pickup.'
                : 'Ask the recipient organization for this code to confirm handoff.'}
            </span>
          </div>
        )}
      </div>

      <div className="actions">
        {user?.role === 'recipient' && listing.status === 'available' && !isExpired && (
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() =>
              runAction(
                () => post(`/listings/${id}/claim`, {}),
                'Claim confirmed — your pickup code is ready.',
              )
            }
          >
            {busy ? 'Claiming…' : 'Claim this food'}
          </button>
        )}

        {isClaimer && listing.status === 'claimed' && (
          <button
            type="button"
            className="btn danger"
            disabled={busy}
            onClick={() => setConfirmAction('release')}
          >
            Release claim
          </button>
        )}

        {isOwner && listing.status === 'available' && (
          <Link to={`/listings/${id}/edit`} className="btn secondary">
            Edit listing
          </Link>
        )}

        {isOwner && (listing.status === 'available' || listing.status === 'claimed') && (
          <button
            type="button"
            className="btn danger"
            disabled={busy}
            onClick={() => setConfirmAction('cancel')}
          >
            Cancel listing
          </button>
        )}

        {!user && listing.status === 'available' && (
          <Link to="/login" className="btn">
            Sign in to claim
          </Link>
        )}
      </div>

      {isOwner && listing.status === 'claimed' && (
        <div className="card info">
          <strong>Confirm handoff</strong>
          <p className="sub">Enter the recipient&apos;s 6-character pickup code to mark completed.</p>
          <form className="complete-form" onSubmit={handleComplete}>
            <input
              type="text"
              placeholder="CODE"
              aria-label="Pickup code"
              value={pickupCode}
              onChange={(e) => setPickupCode(e.target.value.toUpperCase())}
              required
              minLength={4}
              maxLength={12}
            />
            <button className="btn" disabled={busy}>
              {busy ? 'Verifying…' : 'Mark completed'}
            </button>
          </form>
        </div>
      )}

      <PickupMap
        lat={listing.location?.lat}
        lng={listing.location?.lng}
        title={listing.title}
        address={listing.pickupLocation}
        city={listing.city}
      />

      {(isOwner || isClaimer) && (listing.status === 'claimed' || listing.status === 'completed') && (
        <PickupChat listingId={id} userId={userId} />
      )}

      <ConfirmModal
        open={confirmAction === 'release'}
        title="Release this claim?"
        description="The listing will become available again for other organizations to claim."
        confirmLabel="Release claim"
        danger
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() =>
          runAction(
            () => post(`/listings/${id}/cancel-claim`, {}),
            'Claim released — listing is available again.',
          )
        }
      />

      <ConfirmModal
        open={confirmAction === 'cancel'}
        title="Cancel this listing?"
        description="This marks the listing as cancelled and stops new pickups."
        confirmLabel="Cancel listing"
        danger
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() =>
          runAction(() => post(`/listings/${id}/cancel`, {}), 'Listing cancelled.')
        }
      />
    </section>
  );
}

function Form({ title, submit, error, busy, submitLabel = 'Continue', children, footer }) {
  return (
    <section className="form-wrap">
      <form className="form" onSubmit={submit}>
        <div className="eyebrow">FOODBRIDGE COMMUNITY</div>
        <h2>{title}</h2>
        {children}
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>
          {busy ? 'Saving…' : submitLabel} {!busy && <ArrowRight size={16} />}
        </button>
        {footer}
      </form>
    </section>
  );
}

function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      login(await post('/auth/login', { email, password }));
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Form
      title="Welcome back"
      submit={submit}
      error={error}
      busy={busy}
      submitLabel="Sign in"
      footer={
        <p className="form-foot">
          New to FoodBridge?{' '}
          <Link to="/register" className="textlink">
            Create an account
          </Link>
        </p>
      }
    >
      <label>
        Email
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Password
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <div style={{ textAlign: 'right', marginTop: -8 }}>
        <Link to="/forgot-password" className="textlink" style={{ fontSize: 12 }}>
          Forgot password?
        </Link>
      </div>
      <div className="demo">
        <button
          type="button"
          onClick={() => {
            setEmail('donor@foodbridge.demo');
            setPassword('FoodBridge123!');
          }}
        >
          Fill mess demo
        </button>
        <button
          type="button"
          onClick={() => {
            setEmail('recipient@foodbridge.demo');
            setPassword('FoodBridge123!');
          }}
        >
          Fill NGO demo
        </button>
      </div>
      <GoogleSignInButton
        role="recipient"
        onSuccess={(data) => {
          login(data);
          navigate('/dashboard');
        }}
        onError={setError}
      />
    </Form>
  );
}

function Register() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [role, setRole] = useState('recipient');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      login(await post('/auth/register', data));
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Form
      title="Join your food community"
      submit={submit}
      error={error}
      busy={busy}
      submitLabel="Create account"
      footer={
        <p className="form-foot">
          Already have an account?{' '}
          <Link to="/login" className="textlink">
            Sign in
          </Link>
        </p>
      }
    >
      <label>
        Organization
        <input name="orgName" required minLength={2} />
      </label>
      <label>
        Email
        <input name="email" type="email" required />
      </label>
      <label>
        Password
        <input name="password" type="password" minLength={8} required />
      </label>
      <label>
        I am a
        <select name="role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="recipient">NGO / Shelter / Volunteer</option>
          <option value="donor">College / Hostel Mess</option>
        </select>
      </label>
      <label>
        City
        <input name="city" required minLength={2} />
      </label>
      <label>
        Address
        <input name="address" required minLength={3} />
      </label>
      <label>
        Phone
        <input name="phone" required minLength={5} />
      </label>
      <GoogleSignInButton
        role={role}
        onSuccess={(data) => {
          login(data);
          navigate('/dashboard');
        }}
        onError={setError}
      />
    </Form>
  );
}

function ListingForm({ mode = 'create' }) {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [selectedTags, setSelectedTags] = useState([]);
  const [imageUrl, setImageUrl] = useState('/images/pappu-rice.jpg');
  const [uploading, setUploading] = useState(false);
  const [location, setLocation] = useState(null);
  const [initial, setInitial] = useState(null);
  const [loading, setLoading] = useState(mode === 'edit');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== 'edit' || !id) return;
    get(`/listings/${id}`)
      .then((res) => {
        setInitial(res.listing);
        setSelectedTags(res.listing.dietaryTags || []);
        if (res.listing.imageUrl) setImageUrl(res.listing.imageUrl);
        if (res.listing.location?.lat && res.listing.location?.lng) {
          setLocation(res.listing.location);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [mode, id]);

  function toggleTag(tag) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const raw = Object.fromEntries(new FormData(e.currentTarget));
    const payload = {
      title: raw.title,
      description: raw.description,
      category: raw.category,
      foodType: raw.foodType,
      mealSlot: raw.mealSlot,
      dietaryTags: selectedTags,
      quantity: Number(raw.quantity),
      unit: raw.unit,
      estimatedMeals: Number(raw.estimatedMeals),
      pickupLocation: raw.pickupLocation,
      city: raw.city,
      pickupWindowStart: raw.pickupWindowStart,
      pickupWindowEnd: raw.pickupWindowEnd,
      expiresAt: raw.expiresAt,
      allergens: raw.allergens
        ? raw.allergens
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean)
        : [],
      imageUrl: imageUrl.trim() || '/images/hero-mess.jpg',
      location: location || undefined,
      notes: raw.notes || undefined,
    };

    try {
      if (mode === 'edit') {
        await patch(`/listings/${id}`, payload);
        toast('Listing updated');
        navigate(`/listings/${id}`);
      } else {
        const res = await post('/listings', payload);
        toast('Food listing shared with your community');
        navigate(`/listings/${res.listing._id}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <section className="section page">
        <div className="skeleton" />
      </section>
    );
  }

  return (
    <Form
      title={mode === 'edit' ? 'Edit listing' : 'Share surplus food'}
      submit={submit}
      error={error}
      busy={busy}
      submitLabel={mode === 'edit' ? 'Save changes' : 'Publish listing'}
    >
      <label>
        Listing title
        <input name="title" defaultValue={initial?.title || ''} required minLength={3} />
      </label>
      <label>
        Description
        <textarea
          name="description"
          defaultValue={initial?.description || ''}
          required
          minLength={5}
        />
      </label>
      <div className="row">
        <label>
          Food type
          <select name="foodType" defaultValue={initial?.foodType || 'veg'}>
            {foodTypes.map((ft) => (
              <option key={ft.value} value={ft.value}>
                {ft.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Meal slot
          <select name="mealSlot" defaultValue={initial?.mealSlot || 'lunch'}>
            {mealSlots.map((slot) => (
              <option key={slot.value} value={slot.value}>
                {slot.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Category
        <select name="category" defaultValue={initial?.category || 'cooked_meals'}>
          {Object.entries(categories).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="row">
        <label>
          Quantity
          <input
            type="number"
            name="quantity"
            min="1"
            defaultValue={initial?.quantity || ''}
            required
          />
        </label>
        <label>
          Unit
          <select name="unit" defaultValue={initial?.unit || 'meals'}>
            {units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Estimated meals
        <input
          type="number"
          name="estimatedMeals"
          min="0"
          defaultValue={initial?.estimatedMeals ?? ''}
          required
        />
      </label>
      <div>
        <small style={{ fontSize: 12, fontWeight: 700, color: '#425047' }}>Dietary tags</small>
        <div className="checkbox-grid" style={{ marginTop: 8 }}>
          {tags.map((tag) => (
            <label className="chip-check" key={tag}>
              <input
                type="checkbox"
                checked={selectedTags.includes(tag)}
                onChange={() => toggleTag(tag)}
              />
              {formatTag(tag)}
            </label>
          ))}
        </div>
      </div>
      <label>
        Allergens (comma-separated)
        <input
          name="allergens"
          placeholder="e.g. wheat, milk, nuts"
          defaultValue={initial?.allergens?.join(', ') || ''}
        />
      </label>
      <label>
        Pickup address
        <input
          name="pickupLocation"
          defaultValue={initial?.pickupLocation || user?.address || ''}
          required
        />
      </label>
      <label>
        City
        <input name="city" defaultValue={initial?.city || user?.city || ''} required />
      </label>
      <div className="row">
        <label>
          Pickup starts
          <input
            name="pickupWindowStart"
            type="datetime-local"
            defaultValue={toLocalDateTimeInput(initial?.pickupWindowStart)}
            required
          />
        </label>
        <label>
          Pickup ends
          <input
            name="pickupWindowEnd"
            type="datetime-local"
            defaultValue={toLocalDateTimeInput(initial?.pickupWindowEnd)}
            required
          />
        </label>
      </div>
      <label>
        Expires at
        <input
          name="expiresAt"
          type="datetime-local"
          defaultValue={toLocalDateTimeInput(initial?.expiresAt)}
          required
        />
      </label>
      <label>
        Meal photo (upload or pick a preset below)
        <div className="upload-row">
          <label className="btn secondary small upload-btn">
            <Upload size={15} /> {uploading ? 'Uploading…' : 'Upload photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              disabled={uploading}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploading(true);
                setError('');
                try {
                  const res = await uploadImage(file);
                  setImageUrl(res.url);
                  toast(
                    res.provider === 'cloudinary'
                      ? 'Photo uploaded to Cloudinary!'
                      : 'Photo uploaded!',
                  );
                } catch (err) {
                  setError(err.message);
                } finally {
                  setUploading(false);
                  e.target.value = '';
                }
              }}
            />
          </label>
          <input
            type="text"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="/images/pappu-rice.jpg or https://..."
          />
        </div>
      </label>
      {imageUrl && <img src={resolveMediaUrl(imageUrl)} alt="Meal preview" className="upload-preview" />}
      <div className="photo-picker">
        {mealImagePresets.map((preset) => (
          <button
            type="button"
            key={preset.url}
            className={`photo-option ${imageUrl === preset.url ? 'selected' : ''}`}
            onClick={() => setImageUrl(preset.url)}
          >
            <img src={preset.url} alt={preset.label} />
            <span>{preset.label}</span>
          </button>
        ))}
      </div>
      <LocationPickerMap value={location} onChange={setLocation} />
      <label>
        Pickup notes (optional)
        <textarea
          name="notes"
          placeholder="Loading dock details, ring bell, bring insulated bags..."
          defaultValue={initial?.notes || ''}
        />
      </label>
    </Form>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [status, setStatus] = useState('all');
  const [items, setItems] = useState([]);
  const [myStats, setMyStats] = useState({ count: 0, meals: 0, co2ePreventedKg: 0, activeCount: 0 });
  const [loading, setLoading] = useState(true);
  const [resending, setResending] = useState(false);

  const visibleTabs =
    user?.role === 'donor'
      ? statusTabs
      : statusTabs.filter((t) => t.value !== 'available');

  useEffect(() => {
    get('/stats/me').then(setMyStats).catch(() => {});
  }, [user?._id]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ mine: 'true', status, limit: '24' });
    get(`/listings?${params.toString()}`)
      .then((res) => setItems(res.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [status, user?._id]);

  async function handleResend() {
    setResending(true);
    try {
      const res = await post('/auth/resend-verification', {});
      toast(res.message);
    } catch (err) {
      toast(err.message);
    } finally {
      setResending(false);
    }
  }

  return (
    <section className="section page">
      <div className="eyebrow">YOUR COMMUNITY SPACE</div>
      <h1>Hello, {user?.orgName || 'neighbour'}.</h1>
      <p className="sub">
        {user?.role === 'donor'
          ? 'Manage the surplus listings you have shared and confirm pickups.'
          : 'Track food pickups your organization has claimed and completed.'}
      </p>

      {user && !user.emailVerified && (
        <div className="verify-banner">
          <div>
            <strong>Verify your email to post or claim meals</strong>
            <p>Check your inbox (or server dev log if SMTP is not configured) for the link.</p>
          </div>
          <button
            type="button"
            className="btn small"
            disabled={resending}
            onClick={handleResend}
          >
            {resending ? 'Sending…' : 'Resend link'}
          </button>
        </div>
      )}

      <ImpactStats
        compact
        items={[
          ['Completed rescues', myStats.count || 0],
          ['Meals rescued', myStats.meals || 0],
          ['Active listings', myStats.activeCount || 0],
          ['CO₂e prevented', `${myStats.co2ePreventedKg || 0} kg`],
        ]}
      />

      <div className="actions" style={{ marginTop: 0 }}>
        {user?.role === 'donor' && (
          <Link to="/donate" className="btn">
            <Plus size={17} /> Share a listing
          </Link>
        )}
        <PushAlertButton />
      </div>

      <div className="tabs" role="tablist" aria-label="Filter your listings by status">
        {visibleTabs.map((tab) => (
          <button
            type="button"
            role="tab"
            aria-selected={status === tab.value}
            key={tab.value}
            className={`tab ${status === tab.value ? 'active' : ''}`}
            onClick={() => setStatus(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="dashboard-grid">
        {loading ? (
          <div className="grid">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : items.length ? (
          <div className="grid">
            {items.map((listing) => (
              <ListingCard key={listing._id} listing={listing} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Nothing here just yet"
            description={
              user?.role === 'donor'
                ? 'Share a new surplus listing to get it in front of local organizations.'
                : 'Browse the community food board to claim available surplus food.'
            }
          >
            <Link
              to={user?.role === 'donor' ? '/donate' : '/listings'}
              className="btn secondary small"
            >
              {user?.role === 'donor' ? 'Share surplus food' : 'Explore available food'}
            </Link>
          </EmptyState>
        )}
      </div>
    </section>
  );
}

function PickupChat({ listingId, userId }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    get(`/listings/${listingId}/messages`)
      .then((res) => setMessages(res.messages || []))
      .catch(() => {});

    const socket = createAuthedSocket();
    if (!socket) return undefined;
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('chat:join', listingId);
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('chat:message', (msg) => {
      setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [listingId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  async function send(e) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    setSending(true);
    try {
      if (socketRef.current?.connected) {
        await new Promise((resolve, reject) => {
          socketRef.current.emit('chat:send', { listingId, text: clean }, (ack) => {
            if (ack?.ok) resolve(ack.message);
            else reject(new Error(ack?.error || 'Send failed'));
          });
        });
      } else {
        const res = await post(`/listings/${listingId}/messages`, { text: clean });
        setMessages((prev) =>
          prev.some((m) => m._id === res.message._id) ? prev : [...prev, res.message],
        );
      }
      setText('');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="card info">
      <div className="chat-head">
        <strong>Live pickup chat</strong>
        <span className="chat-status">
          <span className={`chat-dot ${connected ? 'live' : ''}`} />
          {connected ? 'Live' : 'Standard'}
        </span>
      </div>
      <div className="chat-list">
        {messages.length ? (
          messages.map((m) => (
            <div
              key={m._id}
              className={`chat-msg ${String(m.sender?._id) === userId ? 'mine' : ''}`}
            >
              <small>
                {m.sender?.orgName || 'Partner'} ·{' '}
                {m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
              </small>
              {m.text}
            </div>
          ))
        ) : (
          <p className="sub">No messages yet. Say namaste and confirm pickup time.</p>
        )}
        <div ref={endRef} />
      </div>
      <form className="chat-form" onSubmit={send}>
        <input
          type="text"
          placeholder="Message the mess / NGO in real time..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
        />
        <button className="btn small" disabled={sending}>
          Send
        </button>
      </form>
    </div>
  );
}

function CampusMap() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    get('/listings?limit=50')
      .then((res) => setListings(res.items || []))
      .catch(() => setListings([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="section page">
      <div className="eyebrow">CAMPUS MESS MAP</div>
      <h1>Surplus meals near you</h1>
      <p className="sub">
        Green pins (V) mark pure-veg surplus and red pins (N) mark non-veg. Click any pin to open
        the listing and get driving directions.
      </p>
      {loading ? (
        <div className="skeleton" style={{ height: 420 }} />
      ) : (
        <AllListingsMap listings={listings} />
      )}
    </section>
  );
}

function Predict() {
  const { user } = useAuth();
  const toast = useToast();
  const [students, setStudents] = useState(500);
  const [day, setDay] = useState('Saturday');
  const [dish, setDish] = useState('');
  const [cookedKg, setCookedKg] = useState('');
  const [useBase, setUseBase] = useState(false);
  const [mode, setMode] = useState('append');
  const [strength, setStrength] = useState('balanced');
  const [result, setResult] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [trainBusy, setTrainBusy] = useState(false);

  const loadInfo = () => get('/ml/info').then(setModelInfo).catch(() => {});

  useEffect(() => {
    loadInfo();
  }, [user?._id, user?.id]);

  useEffect(() => {
    const payload = {
      students,
      day,
      useBase,
      items: dish ? [{ dish, cookedKg: cookedKg ? Number(cookedKg) : undefined }] : undefined,
    };
    post('/ml/predict', payload)
      .then(setResult)
      .catch(() => setResult(null));
  }, [students, day, dish, cookedKg, useBase, modelInfo?.finetuned?.trainedAt]);

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setTrainBusy(true);
    try {
      const csv = await file.text();
      const res = await post('/ml/finetune', {
        csv,
        source: file.name,
        mode: modelInfo?.finetuned ? mode : 'finetune',
        strength,
      });
      setModelInfo(res);
      setUseBase(false);
      const m = res.finetuned?.metrics;
      toast(
        `Fine-tuned on ${m?.messSamples} dish rows — error: ${m?.baseMae} → ${m?.finetunedMae} kg`,
      );
    } catch (err) {
      toast(err.message);
    } finally {
      setTrainBusy(false);
      e.target.value = '';
    }
  }

  async function handleResetModel() {
    setTrainBusy(true);
    try {
      await del('/ml/finetune');
      await loadInfo();
      setUseBase(false);
      toast('Reverted to pretrained base campus model.');
    } catch (err) {
      toast(err.message);
    } finally {
      setTrainBusy(false);
    }
  }

  const ft = modelInfo?.finetuned;
  const activeDishes = (!useBase && ft?.dishes?.length ? ft.dishes : modelInfo?.dishes) || [];
  const isFineTunedActive = result?.modelMode === 'finetuned';

  return (
    <section className="section page detail">
      <div className="eyebrow">REAL ML · ONLINE FINE-TUNED RIDGE REGRESSION</div>
      <h1>Mess Surplus Predictor</h1>
      <p className="sub">
        Starts from a pretrained global model ({modelInfo?.metrics?.samples || 3000} Indian hostel
        dish logs) and performs online MAP fine-tuning when your college or mess uploads its own
        CSV — persisted per mess in MongoDB.
      </p>

      <div className="ml-mode-banner">
        <span className={`metric-pill ${isFineTunedActive ? 'active-ft' : ''}`}>
          Active model:{' '}
          <b>
            {isFineTunedActive
              ? `Fine-tuned for ${user?.orgName || 'your mess'} (${ft?.recordCount} dish rows)`
              : 'Pretrained base campus model'}
          </b>
        </span>
        {ft && (
          <label className="filter-check">
            <input
              type="checkbox"
              checked={useBase}
              onChange={(e) => setUseBase(e.target.checked)}
            />
            Compare with base model
          </label>
        )}
      </div>

      {modelInfo?.metrics && (
        <div className="ml-metrics">
          <span className="metric-pill">
            Base dataset: <b>{modelInfo.metrics.samples}</b> ({modelInfo.metrics.trainRows} train /{' '}
            {modelInfo.metrics.testRows} test)
          </span>
          <span className="metric-pill">
            Base R²: <b>{modelInfo.metrics.r2}</b>
          </span>
          <span className="metric-pill">
            Base MAE: <b>{modelInfo.metrics.mae} kg</b>
          </span>
          {ft?.metrics && (
            <span className="metric-pill active-ft">
              Your mess error: <b>{ft.metrics.baseMae} kg</b> → <b>{ft.metrics.finetunedMae} kg</b>{' '}
              ({ft.metrics.evalSplit})
            </span>
          )}
        </div>
      )}

      <div className="predict-controls">
        <label>
          Expected students
          <input
            type="number"
            min="50"
            max="5000"
            step="10"
            value={students}
            onChange={(e) => setStudents(Number(e.target.value) || 50)}
          />
        </label>
        <label>
          Day of week
          <select value={day} onChange={(e) => setDay(e.target.value)}>
            {weekDays.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <label>
          Dish (optional)
          <select value={dish} onChange={(e) => setDish(e.target.value)}>
            <option value="">All top dishes</option>
            {activeDishes.map((d) => (
              <option key={d.key} value={d.key}>
                {d.label} ({d.samples} logs)
              </option>
            ))}
          </select>
        </label>
        {dish && (
          <label>
            Planned cook (kg)
            <input
              type="number"
              min="1"
              step="0.5"
              placeholder="Auto"
              value={cookedKg}
              onChange={(e) => setCookedKg(e.target.value)}
            />
          </label>
        )}
      </div>

      {result && (
        <>
          <ImpactStats
            compact
            items={[
              ['Students', result.students],
              ['Day', result.day],
              ['Pred. leftover', `${result.totalLeftoverKg} kg`],
              ['Meals saveable', result.estimatedMeals],
            ]}
          />
          <div className="card">
            <table className="predict-table">
              <thead>
                <tr>
                  <th>Dish</th>
                  <th>Planned / Suggested (kg)</th>
                  <th>{isFineTunedActive ? 'Fine-tuned (vs Base)' : 'Predicted leftover'}</th>
                  <th>Waste %</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((item) => (
                  <tr key={item.key}>
                    <td>{item.label}</td>
                    <td>{item.cookedKg} kg</td>
                    <td>
                      <b>{item.leftoverKg} kg</b>
                      {isFineTunedActive && item.baseLeftoverKg !== item.leftoverKg && (
                        <span className="ml-delta"> (base {item.baseLeftoverKg} kg)</span>
                      )}
                    </td>
                    <td>{item.wastePct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="card ml-train-box">
        <div className="chat-head">
          <strong>Online fine-tune for your college / mess</strong>
          <a href={apiUrl('/ml/template')} download="foodbridge_mess_template.csv" className="textlink">
            Download sample CSV template
          </a>
        </div>
        <p className="sub">
          Upload daily logs with columns:{' '}
          <code>no_of_student, day, item_1_name, item_1_cooked, item_1_left_over</code> (supports{' '}
          <code>item_2_*</code>, <code>item_3_*</code>, and even new custom dish names!). Weights
          are anchored toward the pretrained global model so it stays accurate even with small CSVs.
        </p>

        {user ? (
          <>
            <div className="predict-controls" style={{ margin: '6px 0' }}>
              {ft && (
                <label>
                  Update mode
                  <select value={mode} onChange={(e) => setMode(e.target.value)}>
                    <option value="append">Append to existing mess logs (incremental)</option>
                    <option value="finetune">Replace mess logs with new CSV</option>
                  </select>
                </label>
              )}
              <label>
                Adaptation strength
                <select value={strength} onChange={(e) => setStrength(e.target.value)}>
                  <option value="light">Light (trust base model more)</option>
                  <option value="balanced">Balanced (recommended)</option>
                  <option value="strong">Strong (follow your mess closely)</option>
                </select>
              </label>
            </div>
            <div className="actions" style={{ marginTop: 6 }}>
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={trainBusy}
                onChange={handleCsvUpload}
              />
              {ft && (
                <button
                  type="button"
                  className="btn danger small"
                  disabled={trainBusy}
                  onClick={handleResetModel}
                >
                  Reset to base model
                </button>
              )}
            </div>
          </>
        ) : (
          <Link to="/login" className="btn secondary small" style={{ justifySelf: 'start' }}>
            Sign in to fine-tune for your mess
          </Link>
        )}
      </div>
    </section>
  );
}

function About() {
  const faqs = [
    [
      'Who can post surplus food?',
      'Any registered college or hostel mess (boys mess, girls mess, canteen, or dining hall) can post untouched cooked food left after breakfast, lunch, snacks, or dinner.',
    ],
    [
      'Who collects the food?',
      'Verified NGOs, shelters, old-age homes, and student volunteer chapters claim listings and bring clean vessels during the pickup window.',
    ],
    [
      'How does pickup verification work?',
      'When an NGO claims a listing, a private 6-character pickup code is generated and a coordination chat opens. The mess enters that code at handoff to mark the rescue completed.',
    ],
    [
      'How does the Mess Surplus Estimator help?',
      'Based on student headcount and day of the week, messes can see expected leftovers for staple dishes like pappu, rasam, sambar, rice, and chapati to cook smarter and cut waste.',
    ],
  ];

  return (
    <section className="section page detail">
      <div className="eyebrow">ABOUT FOODBRIDGE</div>
      <h1>Annadanam made simple on campus.</h1>
      <p className="sub">
        Every day after hostel meal hours, perfectly edible dal, rice, sambar, chapatis, and tiffins
        go unserved. FoodBridge gives college messes a fast, respectful way to route untouched food
        to people nearby.
      </p>
      <div className="faq-list">
        {faqs.map(([q, a]) => (
          <div className="card" key={q}>
            <h3>{q}</h3>
            <p>{a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await post('/auth/forgot-password', { email });
      setDone(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Form
      title="Forgot password"
      submit={submit}
      error={error}
      busy={busy}
      submitLabel="Send reset link"
      footer={
        <p className="form-foot">
          <Link to="/login" className="textlink">
            Back to sign in
          </Link>
        </p>
      }
    >
      {done ? (
        <p className="sub" style={{ color: '#1d5e3b', fontWeight: 600 }}>
          {done}
        </p>
      ) : (
        <label>
          Account email
          <input
            type="email"
            required
            placeholder="mess@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
      )}
    </Form>
  );
}

function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const token = params.get('token') || '';

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await post('/auth/reset-password', { token, password });
      toast(res.message);
      navigate('/login');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Form
      title="Choose a new password"
      submit={submit}
      error={error || (!token ? 'Missing reset token from link.' : '')}
      busy={busy || !token}
      submitLabel="Update password"
    >
      <label>
        New password (min 8 characters)
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
    </Form>
  );
}

function VerifyEmail() {
  const [params] = useSearchParams();
  const { refreshUser } = useAuth();
  const [state, setState] = useState({ status: 'loading', message: 'Verifying your email…' });
  const token = params.get('token') || '';

  useEffect(() => {
    if (!token) {
      setState({ status: 'error', message: 'Verification token is missing.' });
      return;
    }
    post('/auth/verify-email', { token })
      .then(async (res) => {
        await refreshUser();
        setState({ status: 'ok', message: res.message });
      })
      .catch((err) => setState({ status: 'error', message: err.message }));
  }, [token]);

  return (
    <section className="section page detail">
      <div className="empty">
        <strong>
          {state.status === 'ok'
            ? 'Email verified!'
            : state.status === 'error'
              ? 'Verification failed'
              : 'Verifying…'}
        </strong>
        <p>{state.message}</p>
        <Link to="/dashboard" className="btn small">
          Go to dashboard
        </Link>
      </div>
    </section>
  );
}

function LegalPage({ title, summary, points }) {
  return (
    <section className="section page detail">
      <div className="eyebrow">FOODBRIDGE LEGAL</div>
      <h1>{title}</h1>
      <p className="sub">{summary}</p>
      <div className="faq-list">
        {points.map(([heading, body]) => (
          <div className="card" key={heading}>
            <h3>{heading}</h3>
            <p>{body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <ErrorBoundary>
          <DocumentTitle />
          <ScrollToTop />
          <SocketNotifier />
          <Navbar />
          <main id="main-content">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/listings" element={<Listings />} />
              <Route path="/listings/:id" element={<Detail />} />
              <Route path="/map" element={<CampusMap />} />
              <Route path="/predict" element={<Predict />} />
              <Route path="/about" element={<About />} />
              <Route
                path="/privacy"
                element={
                  <LegalPage
                    title="Privacy Policy"
                    summary="FoodBridge collects only the information needed to coordinate safe campus food pickups."
                    points={[
                      [
                        'Account & pickup data',
                        'Organization name, email, phone, city, and pickup address are used solely to authenticate accounts and coordinate mess-to-NGO handoffs.',
                      ],
                      [
                        'Private pickup codes & chat',
                        'Pickup codes and Socket.io chat threads are strictly visible only to the participating hostel mess and claiming organization.',
                      ],
                      [
                        'Uploaded mess CSV logs',
                        'Fine-tuning CSV uploads are stored per mess in MongoDB to personalize surplus forecasting and can be reset at any time.',
                      ],
                    ]}
                  />
                }
              />
              <Route
                path="/terms"
                element={
                  <LegalPage
                    title="Terms of Use"
                    summary="Guidelines for safe, dignified surplus food redistribution across participating campuses."
                    points={[
                      [
                        'Food safety & freshness',
                        'Messes agree to list only untouched, properly stored edible surplus with accurate allergen labels, veg/non-veg marks, and realistic expiry times.',
                      ],
                      [
                        'Timely pickup & handoff',
                        'Claiming NGOs and volunteers agree to arrive within the pickup window with clean vessels and verify handoff using the private 6-character code.',
                      ],
                      [
                        'Responsible usage',
                        'FoodBridge is a coordination platform; all partner organizations remain responsible for local food-safety compliance and good-faith participation.',
                      ],
                    ]}
                  />
                }
              />
              <Route
                path="/listings/:id/edit"
                element={
                  <ProtectedRoute role="donor">
                    <ListingForm mode="edit" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/donate"
                element={
                  <ProtectedRoute role="donor">
                    <ListingForm mode="create" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route
                path="*"
                element={
                  <section className="section page">
                    <EmptyState title="Page not found" description="That page does not exist.">
                      <Link to="/" className="btn secondary small">
                        Back home
                      </Link>
                    </EmptyState>
                  </section>
                }
              />
            </Routes>
          </main>
          <Footer />
        </ErrorBoundary>
      </ToastProvider>
    </AuthProvider>
  );
}
