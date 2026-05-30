import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
  useLocation,
} from 'react-router-dom'
import MapComponent from './MapComponent.jsx'

// -----------------------------
// API (JWT auth header support)
// -----------------------------
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// -----------------------------
// Cart Context
// -----------------------------
const CartContext = createContext(null)

const readCart = () => {
  try {
    return JSON.parse(localStorage.getItem('cart') || '[]')
  } catch {
    return []
  }
}

const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState(readCart)
  const [appliedCoupon, setAppliedCoupon] = useState(null)
  const [couponDiscount, setCouponDiscount] = useState(0)

  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify(cartItems))
  }, [cartItems])

  const addToCart = ({ restaurantId, restaurantName, item, quantity = 1 }) => {
    setCartItems((prev) => {
      const index = prev.findIndex(
        (cartItem) => cartItem.restaurantId === restaurantId && cartItem.name === item.name
      )
      if (index >= 0) {
        const updated = [...prev]
        updated[index] = {
          ...updated[index],
          quantity: Math.min(10, updated[index].quantity + quantity),
        }
        return updated
      }

      return [
        ...prev,
        {
          restaurantId,
          restaurantName,
          name: item.name,
          price: item.price,
          image: item.image,
          quantity: Math.min(10, Math.max(1, quantity)),
          calories: item.calories || 250,
          protein: item.protein || 8,
          carbs: item.carbs || 30,
          fats: item.fats || 6,
          isVeg: item.isVeg !== undefined ? item.isVeg : true
        },
      ]
    })
  }

  const increaseQty = (restaurantId, name) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.restaurantId === restaurantId && item.name === name
          ? { ...item, quantity: Math.min(10, item.quantity + 1) }
          : item
      )
    )
  }

  const decreaseQty = (restaurantId, name) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.restaurantId === restaurantId && item.name === name
          ? { ...item, quantity: Math.max(1, item.quantity - 1) }
          : item
      )
    )
  }

  const removeFromCart = (restaurantId, name) => {
    setCartItems((prev) =>
      prev.filter((item) => !(item.restaurantId === restaurantId && item.name === name))
    )
  }

  const clearCart = () => {
    setCartItems([])
    setAppliedCoupon(null)
    setCouponDiscount(0)
  }

  const applyCoupon = (couponData, discountAmount) => {
    setAppliedCoupon(couponData)
    setCouponDiscount(discountAmount)
  }

  const removeCoupon = () => {
    setAppliedCoupon(null)
    setCouponDiscount(0)
  }

  const totals = useMemo(() => {
    const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0)
    const totalPrice = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const finalPrice = Math.max(0, totalPrice - couponDiscount)
    return { totalItems, totalPrice, finalPrice }
  }, [cartItems, couponDiscount])

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        increaseQty,
        decreaseQty,
        removeFromCart,
        clearCart,
        appliedCoupon,
        couponDiscount,
        applyCoupon,
        removeCoupon,
        ...totals,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

const useCart = () => {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}

// -----------------------------
// Protected route
// -----------------------------
const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token')
  return token ? children : <Navigate to="/login" replace />
}

// -----------------------------
// Auth UI (glass/gradient)
// -----------------------------
const AuthCard = ({
  title,
  subtitle,
  submitText,
  fields,
  values,
  errors,
  onChange,
  onSubmit,
  loading,
  footerText,
  footerLinkText,
  footerLinkTo,
  formError,
  showResend = false,
  resendStatus = '',
  onResend = null,
}) => {
  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#130a0f] via-[#3a1215] to-[#0f2d1e] px-4 py-10 text-white">
      <div className="pointer-events-none absolute -left-12 top-10 h-40 w-40 animate-pulse rounded-full bg-orange-500/30 blur-2xl" />
      <div className="pointer-events-none absolute -right-10 top-32 h-56 w-56 animate-pulse rounded-full bg-red-500/30 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 left-1/4 h-48 w-48 animate-pulse rounded-full bg-green-500/20 blur-3xl" />

      <section className="mx-auto mt-8 w-full max-w-md rounded-3xl border border-white/25 bg-white/10 p-7 shadow-2xl backdrop-blur-xl animate-[fadeIn_0.5s_ease]">
        <p className="mb-2 inline-flex rounded-full border border-orange-200/30 bg-orange-200/20 px-3 py-1 text-xs tracking-wide text-orange-100">
          Smart Canteen Pro
        </p>
        <h1 className="text-3xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-red-50/80">{subtitle}</p>

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          {fields.map((field) => (
            <label key={field.name} className="block">
              <span className="mb-1 block text-sm font-medium text-orange-50">{field.label}</span>
              <input
                className={`w-full rounded-xl border bg-white/10 px-4 py-3 text-sm outline-none transition placeholder:text-red-100/60 focus:ring-2 ${
                  errors[field.name]
                    ? 'border-red-300 focus:border-red-300 focus:ring-red-300/40'
                    : 'border-white/25 focus:border-orange-300 focus:ring-orange-300/40'
                }`}
                type={field.type}
                name={field.name}
                value={values[field.name]}
                onChange={onChange}
                placeholder={field.placeholder}
              />
              {errors[field.name] ? (
                <p className="mt-1 text-xs text-red-200">{errors[field.name]}</p>
              ) : null}
            </label>
          ))}

          {formError ? (
            <p className="rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-100">{formError}</p>
          ) : null}

          {showResend && onResend && (
            <div className="rounded-xl bg-orange-500/10 border border-orange-500/20 p-3 text-xs space-y-2 animate-[fadeIn_0.3s_ease]">
              <p className="text-orange-200 leading-relaxed">Verification email lost? Click below to send a fresh authentic link:</p>
              <button
                type="button"
                onClick={onResend}
                disabled={resendStatus === 'sending'}
                className="rounded-lg bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/30 px-3 py-1.5 font-bold text-orange-100 transition active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                {resendStatus === 'sending' 
                  ? 'Dispatching link...' 
                  : resendStatus === 'success' 
                    ? 'Link Sent! Check your inbox ✉️' 
                    : 'Resend Verification Link ✉️'}
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-red-500 via-orange-500 to-green-500 px-4 py-3 font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
          >
            {loading ? 'Please wait...' : submitText}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-red-50/80">
          {footerText}{' '}
          <Link className="font-semibold text-orange-200 hover:text-orange-100" to={footerLinkTo}>
            {footerLinkText}
          </Link>
        </p>
      </section>
    </main>
  )
}

// -----------------------------
// Pages
// -----------------------------
const LoginPage = () => {
  const navigate = useNavigate()
  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)

  // Verification handling states
  const [showResend, setShowResend] = useState(false)
  const [unverifiedEmail, setUnverifiedEmail] = useState('')
  const [resendStatus, setResendStatus] = useState('')

  const validate = () => {
    const nextErrors = {}
    if (!values.email.trim()) nextErrors.email = 'Email is required'
    else if (!/\S+@\S+\.\S+/.test(values.email)) nextErrors.email = 'Invalid email format'
    if (!values.password) nextErrors.password = 'Password is required'
    return nextErrors
  }

  const handleChange = (e) => {
    setValues((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }))
    setFormError('')
    setShowResend(false)
  }

  const handleResend = async () => {
    setResendStatus('sending')
    try {
      await api.post('/api/auth/resend-verification', { email: unverifiedEmail })
      setResendStatus('success')
    } catch {
      setResendStatus('error')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const validationErrors = validate()
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length) return

    setLoading(true)
    try {
      const { data } = await api.post('/api/auth/login', values)
      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))
      navigate('/')
    } catch (error) {
      if (error.response?.data?.message === 'UNVERIFIED') {
        setShowResend(true)
        setUnverifiedEmail(error.response?.data?.email || values.email)
        setFormError('Your email address is unverified. Please confirm it in your inbox.')
      } else {
        setFormError(error.response?.data?.message || 'Login failed')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to continue your Smart Canteen Pro journey."
      submitText="Login"
      fields={[
        { name: 'email', label: 'Email', type: 'email', placeholder: 'Enter your email' },
        { name: 'password', label: 'Password', type: 'password', placeholder: 'Enter your password' },
      ]}
      values={values}
      errors={errors}
      onChange={handleChange}
      onSubmit={handleSubmit}
      loading={loading}
      footerText="New here?"
      footerLinkText="Create account"
      footerLinkTo="/signup"
      formError={formError}
      showResend={showResend}
      resendStatus={resendStatus}
      onResend={handleResend}
    />
  )
}

const SignupPage = () => {
  const navigate = useNavigate()
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)
  const [registerSuccess, setRegisterSuccess] = useState(false)

  const validate = () => {
    const nextErrors = {}
    if (!values.name.trim()) nextErrors.name = 'Name is required'
    if (!values.email.trim()) nextErrors.email = 'Email is required'
    else if (!/\S+@\S+\.\S+/.test(values.email)) nextErrors.email = 'Invalid email format'
    if (!values.password) nextErrors.password = 'Password is required'
    else if (values.password.length < 6) nextErrors.password = 'Password must be at least 6 characters'
    return nextErrors
  }

  const handleChange = (e) => {
    setValues((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }))
    setFormError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const validationErrors = validate()
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length) return

    setLoading(true)
    try {
      const { data } = await api.post('/api/auth/register', values)
      if (data.message === 'VERIFICATION_SENT') {
        setRegisterSuccess(true)
      } else {
        localStorage.setItem('token', data.token)
        localStorage.setItem('user', JSON.stringify(data.user))
        navigate('/')
      }
    } catch (error) {
      setFormError(error.response?.data?.message || 'Signup failed')
    } finally {
      setLoading(false)
    }
  }

  if (registerSuccess) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#130a0f] via-[#3a1215] to-[#0f2d1e] px-4 py-10 text-white flex items-center justify-center animate-[fadeIn_0.5s_ease]">
        <div className="pointer-events-none absolute -left-12 top-10 h-40 w-40 animate-pulse rounded-full bg-orange-500/30 blur-2xl" />
        <div className="pointer-events-none absolute -right-10 top-32 h-56 w-56 animate-pulse rounded-full bg-red-500/30 blur-3xl" />
        <div className="pointer-events-none absolute bottom-10 left-1/4 h-48 w-48 animate-pulse rounded-full bg-green-500/20 blur-3xl" />

        <section className="mx-auto w-full max-w-md rounded-3xl border border-white/25 bg-white/10 p-8 shadow-2xl backdrop-blur-xl text-center">
          <div className="mx-auto w-16 h-16 bg-orange-500/10 border border-orange-500/20 rounded-full flex items-center justify-center text-3xl mb-4 animate-[bounce_2s_infinite]">
            ✉️
          </div>
          <h1 className="text-2xl font-black text-orange-200">Verify Your Email</h1>
          <p className="mt-3 text-sm text-slate-300 leading-relaxed">
            Namaste, <strong>{values.name}</strong>! We have registered your account and sent a secure verification link to:
          </p>
          <p className="mt-2 text-sm font-extrabold text-white font-mono bg-white/5 border border-white/10 rounded-lg py-1.5 px-3 inline-block">
            {values.email}
          </p>
          <p className="mt-4 text-xs text-slate-400 leading-relaxed">
            Please open your inbox and click the verification link to activate your Smart Canteen Pro wallet and start pre-ordering!
          </p>
          
          <div className="mt-6 pt-6 border-t border-white/10">
            <Link
              to="/login"
              className="inline-block rounded-xl bg-gradient-to-r from-red-500 via-orange-500 to-green-500 px-6 py-2.5 font-bold text-xs text-white hover:brightness-110 shadow-md active:scale-95 transition"
            >
              Back to Login
            </Link>
          </div>
        </section>
      </main>
    )
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Join Smart Canteen Pro and discover great Indian canteens."
      submitText="Sign up"
      fields={[
        { name: 'name', label: 'Full Name', type: 'text', placeholder: 'Enter your name' },
        { name: 'email', label: 'Email', type: 'email', placeholder: 'Enter your email' },
        { name: 'password', label: 'Password', type: 'password', placeholder: 'Minimum 6 characters' },
      ]}
      values={values}
      errors={errors}
      onChange={handleChange}
      onSubmit={handleSubmit}
      loading={loading}
      footerText="Already have an account?"
      footerLinkText="Login"
      footerLinkTo="/login"
      formError={formError}
    />
  )
}

const HomePage = () => {
  const navigate = useNavigate()
  const { totalItems } = useCart()
  const [search, setSearch] = useState('')
  const [cityFilter, setCityFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [restaurants, setRestaurants] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const user = useMemo(() => {
    const raw = localStorage.getItem('user')
    if (!raw) return null
    try {
      return JSON.parse(raw)
    } catch {
      return null
    }
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  useEffect(() => {
    const fetchRestaurants = async () => {
      try {
        setLoading(true)
        const { data } = await api.get('/api/restaurants')
        setRestaurants(data)
      } catch {
        setError('Unable to load restaurants right now.')
      } finally {
        setLoading(false)
      }
    }

    fetchRestaurants()
  }, [])

  const cities = useMemo(
    () => ['All', ...new Set(restaurants.map((restaurant) => restaurant.location))],
    [restaurants]
  )

  const filteredRestaurants = useMemo(() => {
    return restaurants.filter((restaurant) => {
      const matchesSearch =
        restaurant.name.toLowerCase().includes(search.toLowerCase()) ||
        restaurant.description.toLowerCase().includes(search.toLowerCase()) ||
        restaurant.cuisine.toLowerCase().includes(search.toLowerCase())
      const matchesCity = cityFilter === 'All' || restaurant.location === cityFilter
      const matchesCategory = categoryFilter === 'All' || restaurant.category === categoryFilter
      return matchesSearch && matchesCity && matchesCategory
    })
  }, [restaurants, search, cityFilter, categoryFilter])

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#fff1eb] via-[#ffe7db] to-[#ecfff2] p-6">
      <section className="mx-auto w-full max-w-[98%] rounded-3xl border border-red-100 bg-white/80 p-8 shadow-xl backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-red-600">Smart Canteen Pro</h1>
            <p className="mt-1 text-slate-700">
              Namaste{user?.name ? `, ${user.name}` : ''}! Explore top Indian restaurants.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/profile"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Profile
            </Link>
            <Link
              to="/cart"
              className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-100"
            >
              Cart ({totalItems})
            </Link>
            <button
              onClick={handleLogout}
              className="rounded-xl bg-gradient-to-r from-red-500 via-orange-500 to-green-500 px-5 py-2 text-sm font-semibold text-white shadow hover:brightness-110 cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-[1fr_220px]">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search restaurants, cuisine, or dishes..."
            className="w-full rounded-xl border border-orange-200 bg-white px-4 py-3 text-sm outline-none ring-orange-200 transition focus:ring-2"
          />
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="w-full rounded-xl border border-green-200 bg-white px-4 py-3 text-sm outline-none ring-green-200 transition focus:ring-2"
          >
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>

        {/* Category Tabs */}
        <div className="mt-6 flex flex-wrap gap-2.5">
          {[
            { id: 'All', label: '🍽️ All Food', from: 'from-red-500', to: 'to-orange-500' },
            { id: 'meals', label: '🍔 Savory Meals', from: 'from-orange-500', to: 'to-amber-500' },
            { id: 'sweets', label: '🍰 Sweets & Desserts', from: 'from-pink-500', to: 'to-rose-500' },
          ].map((cat) => {
            const isActive = categoryFilter === cat.id
            return (
              <button
                key={cat.id}
                onClick={() => setCategoryFilter(cat.id)}
                className={`rounded-full px-6 py-2.5 text-sm font-bold tracking-wide transition-all duration-300 shadow-sm ${
                  isActive
                    ? `bg-gradient-to-r ${cat.from} ${cat.to} text-white scale-105 shadow-md ring-2 ring-red-400 ring-offset-2`
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:scale-[1.02]'
                }`}
              >
                {cat.label}
              </button>
            )
          })}
        </div>

        {loading ? <p className="mt-6 text-sm text-slate-600">Loading restaurants...</p> : null}
        {error ? <p className="mt-6 text-sm text-red-600">{error}</p> : null}

        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filteredRestaurants.map((restaurant, index) => (
            <article
              key={restaurant.id}
              role="button"
              tabIndex={0}
              onClick={() => navigate(`/restaurants/${restaurant.id}/menu`)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') navigate(`/restaurants/${restaurant.id}/menu`)
              }}
              className="group cursor-pointer overflow-hidden rounded-2xl border border-white/70 bg-white shadow-md transition duration-300 hover:-translate-y-1 hover:shadow-xl animate-[fadeIn_0.45s_ease]"
              style={{ animationDelay: `${index * 80}ms` }}
            >
              <img
                src={restaurant.image}
                alt={`${restaurant.name} food`}
                className="h-48 w-full object-cover transition duration-500 group-hover:scale-105"
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.onerror = null
                  e.currentTarget.src = '/images/fallback-restaurant.jpg'
                }}
              />
              <div className="p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-slate-800">{restaurant.name}</h2>
                  <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">
                    {restaurant.rating} ★
                  </span>
                </div>
                <p className="text-sm font-medium text-orange-700">{restaurant.location}</p>
                <p className="mt-2 text-sm text-slate-600">{restaurant.description}</p>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-red-500">
                  {restaurant.cuisine}
                </p>
              </div>
            </article>
          ))}
        </div>

        {!filteredRestaurants.length ? (
          <p className="mt-8 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            No restaurants found. Try changing the search term or city filter.
          </p>
        ) : null}
      </section>
    </main>
  )
}

const RestaurantMenuPage = () => {
  const { restaurantId } = useParams()
  const { addToCart, totalItems } = useCart()

  const [restaurant, setRestaurant] = useState(null)
  const [menu, setMenu] = useState([])
  const [quantities, setQuantities] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Reviews states
  const [reviews, setReviews] = useState([])
  const [newRating, setNewRating] = useState(5)
  const [newComment, setNewComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewError, setReviewError] = useState('')

  const user = useMemo(() => {
    const raw = localStorage.getItem('user')
    if (!raw) return null
    try {
      return JSON.parse(raw)
    } catch {
      return null
    }
  }, [])

  const fetchReviews = async () => {
    try {
      const { data } = await api.get(`/api/restaurants/${restaurantId}/reviews`)
      setReviews(data)
    } catch (err) {
      console.warn('Failed to load reviews:', err.message)
    }
  }

  useEffect(() => {
    const fetchMenu = async () => {
      try {
        setLoading(true)
        const { data } = await api.get(`/api/restaurants/${restaurantId}/menu`)
        setRestaurant(data.restaurant)
        setMenu(data.menu)
        setQuantities(Object.fromEntries((data.menu || []).map((item) => [item.name, 1])))
      } catch {
        setError('Could not load this restaurant menu.')
      } finally {
        setLoading(false)
      }
    }

    fetchMenu()
    fetchReviews()
  }, [restaurantId])

  const handleReviewSubmit = async (e) => {
    e.preventDefault()
    if (!newComment.trim()) return

    setSubmittingReview(true)
    setReviewError('')
    try {
      const { data } = await api.post(`/api/restaurants/${restaurantId}/reviews`, {
        rating: newRating,
        comment: newComment,
        userName: user?.name || 'Anonymous'
      })
      setReviews((prev) => [data, ...prev])
      setNewComment('')
      setNewRating(5)

      // Dynamically recalculate average rating locally
      const updatedReviews = [data, ...reviews]
      const avg = updatedReviews.reduce((sum, r) => sum + r.rating, 0) / updatedReviews.length
      setRestaurant((prev) => ({ ...prev, rating: Number(avg.toFixed(1)) }))
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Failed to submit review')
    } finally {
      setSubmittingReview(false)
    }
  }

  const updateQty = (name, delta) => {
    setQuantities((prev) => {
      const current = prev[name] ?? 1
      const next = Math.min(10, Math.max(1, current + delta))
      return { ...prev, [name]: next }
    })
  }

  if (!loading && !restaurant) return <Navigate to="/" replace />

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#fff1eb] via-[#ffe7db] to-[#ecfff2] p-6">
      <section className="mx-auto w-full max-w-[98%] rounded-3xl border border-red-100 bg-white/80 p-8 shadow-xl backdrop-blur">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link to="/" className="text-sm font-medium text-red-500 hover:text-red-600">
            ← Back to restaurants
          </Link>
          <Link
            to="/cart"
            className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-100"
          >
            Cart ({totalItems})
          </Link>
        </div>

        {loading ? <p className="text-sm text-slate-600">Loading menu...</p> : null}
        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <div className="overflow-hidden rounded-2xl border border-white">
          <img
            src={restaurant?.image}
            alt={`${restaurant?.name || 'Restaurant'} menu showcase`}
            className="h-64 w-full object-cover"
            onError={(e) => {
              e.currentTarget.onerror = null
              e.currentTarget.src = '/images/fallback-restaurant.jpg'
            }}
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">{restaurant?.name}</h1>
            <p className="mt-1 text-sm text-orange-700">{restaurant?.location}</p>
          </div>
          <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-700">
            {restaurant?.rating} ★
          </span>
        </div>

        <p className="mt-4 text-slate-600">{restaurant?.description}</p>

        {/* Map Section */}
        <div className="mt-8">
          <MapComponent restaurant={restaurant} height="400px" />
        </div>

        <h2 className="mt-8 text-xl font-semibold text-red-600">Menu</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {menu.map((item) => (
            <article
              key={item.name}
              className="group overflow-hidden rounded-2xl border border-orange-100 bg-white p-3 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
            >
              <img
                src={item.image}
                alt={item.name}
                className="h-36 w-full rounded-xl object-cover transition duration-500 group-hover:scale-105"
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.onerror = null
                  e.currentTarget.src = '/images/fallback-food.jpg'
                }}
              />
                <div className="p-1 pt-3">
                  <h3 className="font-medium text-slate-800">{item.name}</h3>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <p className="text-sm font-semibold text-green-700">₹{item.price}</p>
                    <div className="flex items-center gap-1">
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                        item.isVeg !== false
                          ? 'bg-green-50 text-green-700 border-green-200' 
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}>
                        {item.isVeg !== false ? '🟢 Veg' : '🔴 Non-Veg'}
                      </span>
                      <span className="text-[9px] text-slate-500 font-bold bg-slate-100 px-1.5 py-0.5 rounded">
                        🔥 {item.calories || 250} kcal
                      </span>
                    </div>
                  </div>
                  
                  {/* Macros splits */}
                  <div className="grid grid-cols-3 gap-1 mt-2 text-[9px] text-slate-400 font-mono tracking-tighter border-t border-dashed pt-1.5 mb-2 text-center">
                    <div>P: <span className="font-bold text-slate-600">{item.protein || 8}g</span></div>
                    <div>C: <span className="font-bold text-slate-600">{item.carbs || 30}g</span></div>
                    <div>F: <span className="font-bold text-slate-600">{item.fats || 6}g</span></div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center rounded-lg border border-slate-200">
                    <button
                      onClick={() => updateQty(item.name, -1)}
                      className="px-3 py-1 text-slate-700 hover:bg-slate-50"
                    >
                      -
                    </button>
                    <span className="px-3 py-1 text-sm">{quantities[item.name] || 1}</span>
                    <button
                      onClick={() => updateQty(item.name, 1)}
                      className="px-3 py-1 text-slate-700 hover:bg-slate-50"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() =>
                      addToCart({
                        restaurantId,
                        restaurantName: restaurant?.name,
                        item,
                        quantity: quantities[item.name] || 1,
                      })
                    }
                    className="rounded-lg bg-gradient-to-r from-red-500 via-orange-500 to-green-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
                  >
                    Add to Cart
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Reviews and Feedback Section */}
        <div className="mt-12 border-t border-slate-200 pt-10">
          <h2 className="text-2xl font-bold text-slate-800 mb-6 flex items-center gap-2">
            ⭐ Customer Reviews & Feed
          </h2>

          <div className="grid gap-8 md:grid-cols-[1fr_2fr]">
            {/* Left: Star stats & Leave Review Form */}
            <div className="space-y-6">
              {/* Avg Badge */}
              <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 p-5 shadow-sm text-center">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-widest">Average Rating</p>
                <p className="text-5xl font-black text-slate-800 mt-2 font-mono">{restaurant?.rating || '0.0'}</p>
                <div className="flex justify-center mt-2 text-amber-400 text-lg">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span key={i}>
                      {i < Math.round(restaurant?.rating || 0) ? '★' : '☆'}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-slate-500 mt-2">Based on {reviews.length} reviews</p>
              </div>

              {/* Form */}
              <form onSubmit={handleReviewSubmit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <h3 className="font-bold text-slate-800 text-sm">Write a Review</h3>
                
                {reviewError && (
                  <p className="text-xs text-red-600 bg-red-50 p-2 rounded border border-red-200">{reviewError}</p>
                )}

                {/* Star selection */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Rating</label>
                  <div className="flex gap-1.5 text-2xl text-amber-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setNewRating(star)}
                        className="hover:scale-110 transition"
                      >
                        {star <= newRating ? '★' : '☆'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Comment input */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Comment</label>
                  <textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Tell us what you liked about this canteen..."
                    rows={3}
                    required
                    className="w-full rounded-xl border border-slate-200 p-3 text-xs outline-none focus:ring-2 focus:ring-orange-200"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingReview || !newComment.trim()}
                  className="w-full rounded-xl bg-gradient-to-r from-red-500 to-orange-500 py-2.5 font-bold text-xs text-white hover:brightness-110 shadow disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            </div>

            {/* Right: Review List */}
            <div className="space-y-4">
              <h3 className="font-bold text-slate-800 text-sm">Review Feed</h3>
              
              {!reviews.length ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center bg-slate-50/50">
                  <p className="text-xs text-slate-500">No reviews yet for this canteen. Be the first to write one!</p>
                </div>
              ) : (
                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
                  {reviews.map((review) => (
                    <article key={review._id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm space-y-2 animate-[fadeIn_0.3s_ease]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {/* Avatar */}
                          <div className="w-8 h-8 rounded-full bg-orange-100 border border-orange-200 flex items-center justify-center font-bold text-xs text-orange-700 font-mono">
                            {review.userName.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-800">{review.userName}</p>
                            <div className="flex text-amber-400 text-xs">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <span key={i}>
                                  {i < review.rating ? '★' : '☆'}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full font-mono">
                          {new Date(review.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 pl-10 mt-1 leading-relaxed">{review.comment}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

const CartPage = () => {
  const { 
    cartItems, 
    totalItems, 
    totalPrice, 
    finalPrice,
    appliedCoupon, 
    couponDiscount,
    increaseQty, 
    decreaseQty, 
    removeFromCart, 
    clearCart,
    applyCoupon,
    removeCoupon
  } = useCart()
  
  const [couponCode, setCouponCode] = useState('')
  const [couponLoading, setCouponLoading] = useState(false)
  const [couponError, setCouponError] = useState('')
  const [coupons, setCoupons] = useState([])

  const totalMacros = useMemo(() => {
    return cartItems.reduce((acc, item) => {
      const qty = item.quantity || 1;
      return {
        calories: acc.calories + (item.calories || 250) * qty,
        protein: acc.protein + (item.protein || 8) * qty,
        carbs: acc.carbs + (item.carbs || 30) * qty,
        fats: acc.fats + (item.fats || 6) * qty
      };
    }, { calories: 0, protein: 0, carbs: 0, fats: 0 });
  }, [cartItems]);

  useEffect(() => {
    const fetchCoupons = async () => {
      try {
        const { data } = await api.get('/api/coupons')
        setCoupons(data)
      } catch (error) {
        console.warn('Failed to fetch coupons:', error.message)
      }
    }
    fetchCoupons()
  }, [])

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      setCouponError('Please enter a coupon code')
      return
    }

    setCouponLoading(true)
    setCouponError('')
    
    try {
      const { data } = await api.post('/api/coupons/apply', {
        code: couponCode.trim(),
        totalAmount: totalPrice
      })
      
      applyCoupon(data.coupon, data.discountAmount)
      setCouponCode('')
      setCouponError('')
    } catch (error) {
      setCouponError(error.response?.data?.message || 'Failed to apply coupon')
    } finally {
      setCouponLoading(false)
    }
  }

  const handleRemoveCoupon = () => {
    removeCoupon()
  }

  const applyCouponFromList = (coupon) => {
    setCouponCode(coupon.code)
    setCouponError('')
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#fff1eb] via-[#ffe7db] to-[#ecfff2] p-6">
      <section className="mx-auto w-full max-w-[98%] rounded-3xl border border-red-100 bg-white/80 p-8 shadow-xl backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-red-600">Your Cart</h1>
            <p className="mt-1 text-sm text-slate-600">{totalItems} items added</p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Continue Shopping
            </Link>
            <button
              onClick={clearCart}
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-100"
            >
              Clear Cart
            </button>
          </div>
        </div>

        {!cartItems.length ? (
          <div className="mt-8 rounded-2xl border border-orange-100 bg-orange-50 p-8 text-center">
            <p className="text-slate-700">Your cart is empty. Add delicious dishes to get started.</p>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_350px]">
            <div className="space-y-4">
              <div className="space-y-3">
                {cartItems.map((item) => (
                  <article
                    key={`${item.restaurantId}-${item.name}`}
                    className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-20 w-24 rounded-lg object-cover"
                      onError={(e) => {
                        e.currentTarget.onerror = null
                        e.currentTarget.src = '/images/fallback-food.jpg'
                      }}
                    />
                    <div className="flex-1">
                      <h2 className="font-semibold text-slate-800">{item.name}</h2>
                      <p className="text-xs text-slate-500">{item.restaurantName}</p>
                      <p className="mt-1 text-sm font-semibold text-green-700">₹{item.price}</p>
                    </div>
                    <div className="inline-flex items-center rounded-lg border border-slate-200">
                      <button onClick={() => decreaseQty(item.restaurantId, item.name)} className="px-3 py-1 hover:bg-slate-50">
                        -
                      </button>
                      <span className="px-3 py-1 text-sm">{item.quantity}</span>
                      <button onClick={() => increaseQty(item.restaurantId, item.name)} className="px-3 py-1 hover:bg-slate-50">
                        +
                      </button>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-800">₹{item.price * item.quantity}</p>
                      <button onClick={() => removeFromCart(item.restaurantId, item.name)} className="mt-1 text-xs font-medium text-red-500 hover:text-red-600">
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {/* Coupon Section */}
              <div className="rounded-2xl border border-orange-100 bg-white p-5 shadow-sm">
                <h3 className="text-lg font-semibold text-slate-800 mb-4">Apply Coupon</h3>
                
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => {
                        setCouponCode(e.target.value.toUpperCase())
                        setCouponError('')
                      }}
                      placeholder="Enter coupon code"
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200"
                      disabled={couponLoading}
                    />
                    <button
                      onClick={handleApplyCoupon}
                      disabled={couponLoading || !couponCode.trim()}
                      className="rounded-lg bg-gradient-to-r from-red-500 via-orange-500 to-green-500 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {couponLoading ? 'Applying...' : 'Apply'}
                    </button>
                  </div>
                  
                  {couponError && (
                    <p className="text-sm text-red-600">{couponError}</p>
                  )}

                  {appliedCoupon && (
                    <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-green-800">
                            {appliedCoupon.code} Applied
                          </p>
                          <p className="text-xs text-green-600">
                            {appliedCoupon.discountType === 'percentage' 
                              ? `${appliedCoupon.discountValue}% off` 
                              : `₹${appliedCoupon.discountValue} off`}
                          </p>
                        </div>
                        <button
                          onClick={handleRemoveCoupon}
                          className="text-sm font-medium text-red-500 hover:text-red-600"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Available Offers Section */}
              {coupons.length > 0 && (
                <div className="rounded-2xl border border-dashed border-purple-300 bg-purple-50 p-5">
                  <h3 className="text-lg font-semibold text-purple-800 mb-4">Available Offers</h3>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {coupons.map((coupon) => (
                      <div
                        key={coupon.code}
                        className="rounded-lg border border-dashed border-purple-200 bg-white p-3 cursor-pointer hover:bg-purple-50 transition-colors"
                        onClick={() => applyCouponFromList(coupon)}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-bold text-purple-800">{coupon.code}</p>
                            <p className="text-xs text-purple-600">
                              {coupon.discountType === 'percentage' 
                                ? `${coupon.discountValue}% off` 
                                : `₹${coupon.discountValue} off`}
                              {` • Min ₹${coupon.minOrderAmount}`}
                            </p>
                          </div>
                          <button className="text-xs font-semibold text-purple-600 hover:text-purple-800">
                            Apply
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <aside className="h-fit space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-lg font-semibold text-slate-800">Order Summary</h3>
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Items</span>
                    <span>{totalItems}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>₹{totalPrice}</span>
                  </div>
                  {couponDiscount > 0 && (
                    <div className="flex justify-between text-green-600">
                      <span>Coupon Discount</span>
                      <span>-₹{couponDiscount}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-semibold text-slate-800 text-base pt-2 border-t">
                    <span>Total</span>
                    <span>₹{finalPrice}</span>
                  </div>
                </div>
                <Link 
                  to="/checkout" 
                  className="mt-5 w-full rounded-xl bg-gradient-to-r from-red-500 via-orange-500 to-green-500 px-4 py-2.5 font-semibold text-white hover:brightness-110 text-center block"
                >
                  Checkout • ₹{finalPrice}
                </Link>
              </div>

              {/* Macro Nutrition Summary */}
              {totalItems > 0 && (
                <div className="rounded-2xl border border-orange-100 bg-gradient-to-br from-orange-50/40 to-amber-50/30 p-5 shadow-sm space-y-4 animate-[fadeIn_0.3s_ease]">
                  <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5 uppercase tracking-widest">
                    🥗 Nutrition Summary
                  </h4>
                  
                  {/* Calorie Card */}
                  <div className="bg-white rounded-xl border border-orange-100 p-3 flex justify-between items-center shadow-sm">
                    <span className="text-xs font-semibold text-slate-500">Total Calories</span>
                    <span className="text-sm font-extrabold text-orange-600 font-mono">🔥 {totalMacros.calories} kcal</span>
                  </div>
                  
                  {/* Macro Progress splits */}
                  <div className="space-y-3 pt-2 text-xs">
                    {/* Protein */}
                    <div className="space-y-1">
                      <div className="flex justify-between font-medium">
                        <span className="text-slate-600">Protein</span>
                        <span className="font-bold font-mono">{totalMacros.protein}g</span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-red-500 rounded-full transition-all duration-500" 
                          style={{ width: `${Math.min(100, (totalMacros.protein / 50) * 100)}%` }}
                        ></div>
                      </div>
                    </div>
                    
                    {/* Carbs */}
                    <div className="space-y-1">
                      <div className="flex justify-between font-medium">
                        <span className="text-slate-600">Carbs</span>
                        <span className="font-bold font-mono">{totalMacros.carbs}g</span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-amber-500 rounded-full transition-all duration-500" 
                          style={{ width: `${Math.min(100, (totalMacros.carbs / 200) * 100)}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Fats */}
                    <div className="space-y-1">
                      <div className="flex justify-between font-medium">
                        <span className="text-slate-600">Fats</span>
                        <span className="font-bold font-mono">{totalMacros.fats}g</span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-pink-500 rounded-full transition-all duration-500" 
                          style={{ width: `${Math.min(100, (totalMacros.fats / 70) * 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}
      </section>
    </main>
  )
}

const CheckoutPage = () => {
  const navigate = useNavigate()
  const { 
    cartItems, 
    totalItems, 
    totalPrice, 
    finalPrice,
    appliedCoupon, 
    couponDiscount,
    clearCart
  } = useCart()
  
  const [loading, setLoading] = useState(false)
  const [paymentProcessing, setPaymentProcessing] = useState(false)
  const [error, setError] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState({
    name: '',
    phone: '',
    address: '',
    landmark: '',
    city: '',
    pincode: ''
  })

  // Simulated Payment Gateway states
  const [showGateway, setShowGateway] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('card') // 'card', 'upi', 'netbanking'
  const [gatewayStep, setGatewayStep] = useState('select') // 'select', 'processing'
  const [cardDetails, setCardDetails] = useState({ number: '', expiry: '', cvv: '', name: '' })
  const [upiId, setUpiId] = useState('')
  const [netbank, setNetbank] = useState('sbi')
  const [processingStatus, setProcessingStatus] = useState('')
  const [orderData, setOrderData] = useState(null)
  const [paymentOption, setPaymentOption] = useState('upi_qr')
  const pickupTimeSlot = 'ASAP'

  const user = useMemo(() => {
    const raw = localStorage.getItem('user')
    if (!raw) return null
    try {
      return JSON.parse(raw)
    } catch {
      return null
    }
  }, [])

  useEffect(() => {
    if (!cartItems.length) {
      navigate('/cart')
      return
    }
    
    // Pre-fill user details
    if (user) {
      setDeliveryAddress(prev => ({
        ...prev,
        name: user.name || '',
        phone: user.phone || ''
      }))
    }
  }, [cartItems, navigate, user])

  const handleAddressChange = (field, value) => {
    setDeliveryAddress(prev => ({ ...prev, [field]: value }))
    setError('')
  }

  const validateAddress = () => {
    const required = ['name', 'phone', 'address', 'city', 'pincode']
    const missing = required.filter(field => !deliveryAddress[field].trim())
    
    if (missing.length > 0) {
      setError('Please fill in all required delivery details')
      return false
    }
    
    if (deliveryAddress.phone.length < 10) {
      setError('Please enter a valid 10-digit phone number')
      return false
    }
    
    if (deliveryAddress.pincode.length < 6) {
      setError('Please enter a valid 6-digit pincode')
      return false
    }
    
    return true
  }

  const handlePayment = async () => {
    if (!validateAddress()) return

    setPaymentProcessing(true)
    setError('')

    try {
      // Create payment order
      const { data } = await api.post('/api/payment/create-order', {
        amount: grandTotal,
        orderData: {
          items: cartItems,
          totalAmount: totalPrice,
          couponCode: appliedCoupon?.code,
          couponDiscount: couponDiscount,
          finalAmount: finalPrice,
          deliveryAddress: deliveryAddress,
          pickupTime: pickupTimeSlot
        }
      })
      
      setOrderData(data)

      if (paymentOption === 'upi_qr') {
        // Open simulated UPI QR Code Scanner directly
        setPaymentMethod('upi')
        setGatewayStep('select')
        setShowGateway(true)
        setPaymentProcessing(false)
      } else if (window.Razorpay) {
        const options = {
          key: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_SuPFQsNYgktkZP',
          amount: data.amount,
          currency: data.currency,
          name: 'Smart Canteen Pro',
          description: 'Canteen Order Payment',
          image: 'https://cdn-icons-png.flaticon.com/512/3081/3081840.png',
          order_id: data.order_id,
          handler: async function (response) {
            try {
              setPaymentProcessing(true)
              const verifyData = {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                orderData: {
                  items: cartItems,
                  totalAmount: totalPrice,
                  couponCode: appliedCoupon?.code,
                  couponDiscount: couponDiscount,
                  finalAmount: finalPrice,
                  deliveryAddress: deliveryAddress,
                  pickupTime: pickupTimeSlot
                }
              }

              const { data: verifyResponse } = await api.post('/api/payment/verify', verifyData)
              
              clearCart()
              setPaymentProcessing(false)
              navigate('/payment-success', { 
                state: { 
                  order: verifyResponse.order,
                  paymentId: verifyResponse.paymentId 
                } 
              })
            } catch (err) {
              console.error('Payment verification failed:', err)
              setError('Payment verification failed. Please check your bank account or try again.')
              setPaymentProcessing(false)
            }
          },
          prefill: {
            name: deliveryAddress.name,
            contact: deliveryAddress.phone,
            email: user?.email || ''
          },
          notes: {
            address: deliveryAddress.address
          },
          theme: {
            color: '#DC2626'
          },
          modal: {
            ondismiss: function () {
              setPaymentProcessing(false)
            }
          }
        }

        const rzp = new window.Razorpay(options)
        rzp.open()
      } else {
        // Fallback to simulated offline gateway if Razorpay script is blocked
        setGatewayStep('select')
        setShowGateway(true)
      }
    } catch (error) {
      console.error('Payment initiation failed:', error)
      setError(error.response?.data?.message || 'Payment failed. Please try again.')
      setPaymentProcessing(false)
    }
  }

  const completeGatewayPayment = async () => {
    if (paymentMethod === 'card') {
      if (!cardDetails.name.trim() || !cardDetails.number.trim() || !cardDetails.expiry.trim() || !cardDetails.cvv.trim()) {
        alert('Please fill in all card details')
        return
      }
    } else if (paymentMethod === 'upi' && paymentOption !== 'upi_qr') {
      if (!upiId.trim() || !upiId.includes('@')) {
        alert('Please enter a valid UPI ID (e.g. user@upi)')
        return
      }
    }

    setGatewayStep('processing')
    
    const statuses = [
      'Establishing secure 256-bit SSL connection...',
      'Contacting authorization gateway...',
      'Verifying transaction with issuing bank...',
      'Finalizing secure token exchange...'
    ]

    for (let i = 0; i < statuses.length; i++) {
      setProcessingStatus(statuses[i])
      await new Promise(resolve => setTimeout(resolve, 800))
    }

    try {
      // Prepare verify request
      const verifyData = {
        razorpay_order_id: orderData.order_id,
        razorpay_payment_id: `pay_mock_${Date.now()}`,
        razorpay_signature: 'mock_signature',
        orderData: {
          items: cartItems,
          totalAmount: totalPrice,
          couponCode: appliedCoupon?.code,
          couponDiscount: couponDiscount,
          finalAmount: finalPrice,
          deliveryAddress: deliveryAddress,
          pickupTime: pickupTimeSlot
        }
      }

      const { data: verifyResponse } = await api.post('/api/payment/verify', verifyData)
      
      clearCart()
      setShowGateway(false)
      setPaymentProcessing(false)
      navigate('/payment-success', { 
        state: { 
          order: verifyResponse.order,
          paymentId: verifyResponse.paymentId 
        } 
      })
    } catch (error) {
      console.error('Payment verification failed:', error)
      setError('Payment verification failed. Please try again.')
      setShowGateway(false)
      setPaymentProcessing(false)
    }
  }

  const deliveryCharge = finalPrice > 500 ? 0 : 30
  const taxes = Math.round(finalPrice * 0.05) // 5% tax
  const grandTotal = finalPrice + deliveryCharge + taxes

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#fff1eb] via-[#ffe7db] to-[#ecfff2] p-6">
      <section className="mx-auto w-full max-w-[98%] rounded-3xl border border-red-100 bg-white/80 p-8 shadow-xl backdrop-blur">
        <div className="flex items-center gap-4 mb-6">
          <Link 
            to="/cart" 
            className="text-sm font-medium text-red-500 hover:text-red-600"
          >
            ← Back to Cart
          </Link>
          <h1 className="text-3xl font-bold text-red-600">Checkout</h1>
        </div>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 border border-red-200 p-4">
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-[1fr_350px]">
          {/* Delivery Details */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-semibold text-slate-800 mb-4">Delivery Details</h2>
              
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={deliveryAddress.name}
                    onChange={(e) => handleAddressChange('name', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200"
                    placeholder="Enter your name"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={deliveryAddress.phone}
                    onChange={(e) => handleAddressChange('phone', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200"
                    placeholder="Enter phone number"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Delivery Address *
                </label>
                <textarea
                  value={deliveryAddress.address}
                  onChange={(e) => handleAddressChange('address', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200"
                  rows={3}
                  placeholder="Enter your complete address"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 mt-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Landmark
                  </label>
                  <input
                    type="text"
                    value={deliveryAddress.landmark}
                    onChange={(e) => handleAddressChange('landmark', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200"
                    placeholder="Nearby landmark"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    value={deliveryAddress.city}
                    onChange={(e) => handleAddressChange('city', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200"
                    placeholder="Enter city"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Pincode *
                </label>
                <input
                  type="text"
                  value={deliveryAddress.pincode}
                  onChange={(e) => handleAddressChange('pincode', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200"
                  placeholder="Enter pincode"
                  maxLength={6}
                />
              </div>


            </div>

            {/* Order Items */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-semibold text-slate-800 mb-4">Order Items</h2>
              <div className="space-y-3">
                {cartItems.map((item) => (
                  <div key={`${item.restaurantId}-${item.name}`} className="flex items-center gap-3">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-12 w-12 rounded-lg object-cover"
                      onError={(e) => {
                        e.currentTarget.onerror = null
                        e.currentTarget.src = '/images/fallback-food.jpg'
                      }}
                    />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-800">{item.name}</p>
                      <p className="text-xs text-slate-500">{item.restaurantName}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-800">₹{item.price * item.quantity}</p>
                      <p className="text-xs text-slate-500">Qty: {item.quantity}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Order Summary */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-semibold text-slate-800 mb-4">Order Summary</h2>
              
              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Items ({totalItems})</span>
                  <span>₹{totalPrice}</span>
                </div>
                
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>Coupon Discount</span>
                    <span>-₹{couponDiscount}</span>
                  </div>
                )}
                
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>₹{finalPrice}</span>
                </div>
                
                <div className="flex justify-between text-slate-600">
                  <span>Taxes (5%)</span>
                  <span>₹{taxes}</span>
                </div>
                
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Charge</span>
                  <span>{deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}</span>
                </div>
                
                <div className="flex justify-between font-semibold text-slate-800 text-base pt-3 border-t">
                  <span>Grand Total</span>
                  <span>₹{grandTotal}</span>
                </div>
              </div>
              
              {/* Payment Method Selector */}
              <div className="mt-5 space-y-2">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest">Select Payment Method</label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setPaymentOption('upi_qr')}
                    className={`rounded-xl py-2.5 px-2 font-bold border transition duration-200 text-center ${
                      paymentOption === 'upi_qr'
                        ? 'bg-gradient-to-r from-orange-500 to-red-500 border-transparent text-white shadow-md scale-[1.01]'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:scale-[1.01]'
                    }`}
                  >
                    📱 UPI QR Scanner
                    <span className="block text-[8px] font-normal opacity-90 mt-0.5">Instant Delivery Scan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentOption('razorpay')}
                    className={`rounded-xl py-2.5 px-2 font-bold border transition duration-200 text-center ${
                      paymentOption === 'razorpay'
                        ? 'bg-gradient-to-r from-orange-500 to-red-500 border-transparent text-white shadow-md scale-[1.01]'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:scale-[1.01]'
                    }`}
                  >
                    💳 Cards / Netbanking
                    <span className="block text-[8px] font-normal opacity-90 mt-0.5">Via Razorpay Gateway</span>
                  </button>
                </div>
              </div>

              <button
                onClick={handlePayment}
                disabled={paymentProcessing}
                className="mt-6 w-full rounded-xl bg-gradient-to-r from-red-500 via-orange-500 to-green-500 px-4 py-3 font-semibold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70 transition-all shadow-md"
              >
                {paymentProcessing ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Opening secure gateway...
                  </span>
                ) : (
                  `Pay Now • ₹${grandTotal}`
                )}
              </button>
              
              <p className="mt-3 text-xs text-slate-500 text-center">
                Secure payment gateway supported
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Simulated Secure Payment Gateway Overlay */}
      {showGateway && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-[fadeIn_0.2s_ease]">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-orange-100 bg-white text-slate-800 shadow-2xl animate-[scaleIn_0.3s_ease]">
            {/* Header */}
            <div className="bg-gradient-to-r from-red-50 via-orange-50 to-green-50 px-6 py-5 border-b border-orange-100 flex justify-between items-center">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Secure Payment Gateway</p>
                <h3 className="text-lg font-extrabold text-slate-800 flex items-center gap-1.5">
                  Smart Canteen Pay <span className="text-[10px] bg-green-100 text-green-700 font-bold px-1.5 py-0.5 rounded border border-green-200">TEST</span>
                </h3>
              </div>
              <button 
                onClick={() => {
                  setShowGateway(false)
                  setPaymentProcessing(false)
                }} 
                className="rounded-full bg-slate-100 p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-all font-bold text-xs"
              >
                ✕
              </button>
            </div>

            {gatewayStep === 'select' ? (
              <div className="p-6 space-y-5">
                <div className="flex justify-between items-center rounded-xl bg-orange-50/50 border border-orange-100/50 px-4 py-3">
                  <span className="text-xs text-slate-500 font-medium">Total Amount Payable</span>
                  <span className="text-xl font-black text-orange-600">₹{grandTotal}</span>
                </div>

                <div className="space-y-4 text-xs text-center">
                  {/* Live Generated UPI QR Code */}
                  <div className="flex flex-col items-center justify-center p-4 bg-slate-50 rounded-2xl border border-slate-100 relative">
                    <p className="text-[10px] font-bold text-slate-500 mb-2 uppercase tracking-widest">Scan this QR Code to Pay</p>
                    
                                    <div className="relative p-2 bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden group">
                      <img 
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=upi://pay?pa=${import.meta.env.VITE_UPI_ID || 'bhoomisharma675@okhdfcbank'}%26pn=Smart%20Canteen%20Pro%26am=${grandTotal}%26cu=INR`} 
                        alt="UPI QR Code" 
                        className="w-40 h-40"
                      />
                      {/* Animated Laser Scanning Line */}
                      <div className="absolute left-0 right-0 top-0 h-1 bg-red-500 shadow-[0_0_8px_#ef4444] animate-[scan_2.2s_infinite_ease-in-out] pointer-events-none"></div>
                    </div>
                    
                    <p className="text-[9px] font-bold text-slate-400 mt-3 italic tracking-wide">Merchant: Smart Canteen Pro • Amount: ₹{grandTotal}</p>
                  </div>

                  <div className="rounded-xl bg-orange-50 border border-orange-100 p-3.5 text-left">
                    <p className="font-bold text-orange-800 text-[11px] uppercase tracking-wide">Payment Instructions:</p>
                    <p className="text-[10px] text-slate-600 mt-1">1. Open Google Pay, PhonePe, Paytm, or any UPI app on your phone.</p>
                    <p className="text-[10px] text-slate-600">2. Scan the QR code above.</p>
                    <p className="text-[10px] text-slate-600">3. Tap **Confirm Payment** below to instantly authorize and place your order.</p>
                  </div>

                  <button
                    onClick={completeGatewayPayment}
                    className="w-full rounded-xl bg-gradient-to-r from-red-500 via-orange-500 to-green-500 py-3.5 font-bold text-white hover:brightness-110 shadow-md transition-all text-sm tracking-wide flex items-center justify-center gap-2 transform active:scale-95"
                  >
                    🔒 Confirm Payment
                  </button>
                </div>
              </div>
            ) : (
              /* Processing Step */
              <div className="p-10 flex flex-col items-center justify-center space-y-6 animate-[fadeIn_0.3s_ease] text-slate-800">
                <div className="relative w-20 h-20">
                  <div className="absolute inset-0 border-4 border-slate-100 rounded-full"></div>
                  <div className="absolute inset-0 border-4 border-t-transparent border-orange-500 rounded-full animate-spin"></div>
                  <div className="absolute inset-0 flex items-center justify-center text-3xl">🔒</div>
                </div>
                <div className="text-center space-y-2.5">
                  <h4 className="font-extrabold text-lg text-slate-800">Authorizing Secure Transaction</h4>
                  <p className="text-xs text-orange-600 font-mono tracking-wide bg-orange-500/10 px-3 py-1 rounded-full border border-orange-500/10 animate-pulse">{processingStatus}</p>
                  <p className="text-[10px] text-slate-400 mt-2">Connecting directly to payment processor SSL channels...</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  )
}

const PaymentSuccessPage = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { order, paymentId } = location.state || {}

  useEffect(() => {
    if (!order || !paymentId) {
      navigate('/cart')
    }
  }, [order, paymentId, navigate])

  const handleContinueShopping = () => {
    navigate('/')
  }

  if (!order || !paymentId) {
    return null
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#fff1eb] via-[#ffe7db] to-[#ecfff2] p-6 flex items-center justify-center animate-[fadeIn_0.5s_ease]">
      <section className="mx-auto max-w-2xl w-full rounded-3xl border border-green-100 bg-white/80 p-8 shadow-xl backdrop-blur text-center">
        <div className="mb-6">
          <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center shadow-inner animate-[scaleIn_0.3s_ease]">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        </div>

        <h1 className="text-3xl font-bold text-green-600 mb-2">Payment Successful!</h1>
        <p className="text-slate-600 mb-6 font-medium">Your order has been placed successfully</p>

        <div className="bg-green-50/70 border border-green-200 rounded-2xl p-6 mb-6 text-left shadow-sm backdrop-blur">
          <h3 className="font-extrabold text-slate-800 mb-4 flex items-center gap-1.5 text-base border-b border-green-200/50 pb-2">
            📝 Order Receipt Details
          </h3>
          
          <div className="space-y-3.5 text-sm text-slate-700">
            <div className="flex justify-between items-center bg-white/60 border border-green-100 rounded-xl px-4 py-2.5">
              <span className="text-slate-500 font-semibold">Collection Token:</span>
              <span className="font-black text-xs text-green-800 bg-green-100 px-3 py-1 rounded-full uppercase tracking-wider font-mono">
                SCP-{order._id.slice(-6).toUpperCase()}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-500">Transaction Status:</span>
              <span className="font-bold text-green-600 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                Successful & Settled
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-500">Order ID:</span>
              <span className="font-bold font-mono text-xs">{order._id}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-500">Payment ID:</span>
              <span className="font-bold font-mono text-xs">{paymentId}</span>
            </div>

            <div className="border-t border-green-200/40 my-3 pt-3">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Purchased Items</p>
              <div className="space-y-2">
                {order.items?.map((item, idx) => (
                  <div key={idx} className="flex justify-between text-xs font-medium">
                    <span className="text-slate-600">{item.name} x {item.quantity}</span>
                    <span className="font-bold text-slate-800">₹{item.price * item.quantity}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-green-200/50 pt-3 flex justify-between items-center text-sm font-bold text-slate-800">
              <span>Total Amount Settled</span>
              <span className="text-green-700 text-base">₹{order.finalAmount}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-green-200/30 bg-green-50/50 p-4 mb-6 text-center shadow-inner">
          <p className="text-xs text-green-700 leading-relaxed font-semibold">
            🎉 Namaste! Your payment of <strong>₹{order.finalAmount}</strong> has been cleared. The dishes have been submitted directly to the canteen kitchen. Please show your <strong>Collection Token (SCP-{order._id.slice(-6).toUpperCase()})</strong> at the counter to claim your hot meal!
          </p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleContinueShopping}
            className="w-full rounded-xl bg-gradient-to-r from-red-500 via-orange-500 to-green-500 px-4 py-3.5 text-sm font-semibold text-white hover:brightness-110 shadow-md transition active:scale-[0.98]"
          >
            Continue Shopping
          </button>
        </div>
      </section>
    </main>
  )
}



const ProfilePage = () => {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(true)

  const mockOrders = [
    { id: 'ORD-1024', restaurant: "Haldiram's", items: 'Raj Kachori, Chole Bhature', total: 380, status: 'Delivered' },
    { id: 'ORD-1025', restaurant: 'Saravana Bhavan', items: 'Masala Dosa, Filter Coffee', total: 300, status: 'Delivered' },
    { id: 'ORD-1026', restaurant: 'Sagar Ratna', items: 'Rava Dosa, Medu Vada', total: 420, status: 'Preparing' },
  ]

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const { data } = await api.get('/api/auth/me')
        setUser(data.user)
        localStorage.setItem('user', JSON.stringify(data.user))
      } catch {
        const fallbackUser = localStorage.getItem('user')
        if (fallbackUser) setUser(JSON.parse(fallbackUser))
        else setError('Unable to load profile details')
      }
    }
    loadProfile()
  }, [])

  useEffect(() => {
    const fetchUserOrders = async () => {
      try {
        setOrdersLoading(true)
        const { data } = await api.get('/api/admin/orders')
        if (user) {
          const userOrders = data.filter(o => String(o.userId) === String(user.id || user._id))
          setOrders(userOrders)
        }
      } catch (err) {
        console.warn('Failed to load real user orders:', err.message)
      } finally {
        setOrdersLoading(false)
      }
    }
    if (user) {
      fetchUserOrders()
    }
  }, [user])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  // Combine real database orders with mock orders to keep the profile page looking full and premium!
  const displayOrders = useMemo(() => {
    if (orders.length > 0) {
      return orders.map(o => ({
        id: o._id,
        restaurant: o.items[0]?.restaurantName || 'Smart Canteen',
        items: o.items.map(item => `${item.name} x${item.quantity}`).join(', '),
        total: o.finalAmount,
        status: o.orderStatus === 'preparing' ? 'Cooking 🔥' : o.orderStatus === 'ready' ? 'Ready 🛎️' : 'Delivered ✅',
        rawStatus: o.orderStatus,
        isReal: true
      }))
    }
    return mockOrders.map(mo => ({ ...mo, isReal: false }))
  }, [orders])

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#fff1eb] via-[#ffe7db] to-[#ecfff2] p-6">
      <section className="mx-auto w-full max-w-[98%] rounded-3xl border border-red-100 bg-white/80 p-8 shadow-xl backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-red-600">Profile Dashboard</h1>
            <p className="mt-1 text-sm text-slate-600">Manage your account and review your orders</p>
          </div>
          <div className="flex gap-2">
            <Link to="/" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Home
            </Link>
            <button onClick={handleLogout} className="rounded-xl bg-gradient-to-r from-red-500 via-orange-500 to-green-500 px-4 py-2 text-sm font-semibold text-white hover:brightness-110 cursor-pointer">
              Logout
            </button>
          </div>
        </div>

        {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}

        <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr]">
          <section className="rounded-2xl border border-orange-100 bg-white p-5">
            <h2 className="mb-4 text-lg font-semibold text-slate-800 font-bold">Account Details</h2>
            <div className="space-y-3 text-sm">
              <div className="rounded-lg bg-orange-50 p-3">
                <p className="text-xs text-slate-500 font-bold">Name</p>
                <p className="font-bold text-slate-800">{user?.name || 'Not available'}</p>
              </div>
              <div className="rounded-lg bg-green-50 p-3">
                <p className="text-xs text-slate-500 font-bold">Email</p>
                <p className="font-bold text-slate-800">{user?.email || 'Not available'}</p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-red-100 bg-white p-5">
            <h2 className="mb-4 text-lg font-semibold text-slate-800 font-bold">Past Orders</h2>
            <div className="space-y-3">
              {displayOrders.map((order) => (
                <article key={order.id} className="rounded-xl border border-slate-200 p-4 bg-white hover:shadow transition duration-200">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-slate-800 text-xs font-mono">#{order.id.slice(-8).toUpperCase()}</p>
                    <div className="flex gap-2">
                      {order.isReal && (
                        <span className="bg-orange-100 text-orange-700 font-bold text-[9px] px-1.5 py-0.5 rounded-full border border-orange-200">
                          Live Active
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          order.rawStatus === 'delivered' || order.status === 'Delivered'
                            ? 'bg-green-100 text-green-700' 
                            : 'bg-orange-100 text-orange-700 animate-pulse'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-sm font-bold text-red-600">{order.restaurant}</p>
                  <p className="mt-1 text-xs text-slate-500">{order.items}</p>
                  
                  <div className="mt-3 flex justify-between items-center pt-3 border-t border-dashed border-slate-100">
                    <p className="text-sm font-extrabold text-slate-800">₹{order.total}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </section>
    </main>
  )
}

const VerifyEmailPage = () => {
  const navigate = useNavigate()
  const location = useLocation()
  
  const queryParams = new URLSearchParams(location.search)
  const status = queryParams.get('status')

  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#130a0f] via-[#3a1215] to-[#0f2d1e] px-4 py-10 text-white flex items-center justify-center animate-[fadeIn_0.5s_ease]">
      <div className="pointer-events-none absolute -left-12 top-10 h-40 w-40 animate-pulse rounded-full bg-orange-500/30 blur-2xl" />
      <div className="pointer-events-none absolute -right-10 top-32 h-56 w-56 animate-pulse rounded-full bg-red-500/30 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 left-1/4 h-48 w-48 animate-pulse rounded-full bg-green-500/20 blur-3xl" />

      <section className="mx-auto w-full max-w-md rounded-3xl border border-white/25 bg-white/10 p-8 shadow-2xl backdrop-blur-xl text-center">
        {status === 'success' ? (
          <div className="space-y-5 animate-[scaleIn_0.3s_ease]">
            <div className="mx-auto w-16 h-16 bg-green-500/10 border border-green-500/20 rounded-full flex items-center justify-center text-3xl mb-4 text-green-400">
              ✓
            </div>
            <h1 className="text-2xl font-black text-green-400">Email Verified!</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Namaste! Your email address has been successfully verified. Your Smart Canteen Pro account is now fully active.
            </p>
            <p className="text-xs text-slate-400">
              You can now log in to order delicious food and skip the canteen queues!
            </p>
            <div className="pt-4">
              <Link
                to="/login"
                className="inline-block rounded-xl bg-gradient-to-r from-red-500 via-orange-500 to-green-500 px-6 py-3 font-bold text-xs text-white hover:brightness-110 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                Go to Login Screen
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5 animate-[fadeIn_0.3s_ease]">
            <div className="mx-auto w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center text-3xl mb-4 text-red-400">
              ⚠
            </div>
            <h1 className="text-2xl font-black text-red-400">Verification Pending</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              We are waiting for you to verify your email. Please click the authentic link inside the email we sent you.
            </p>
            <div className="pt-4 flex gap-2 justify-center">
              <Link
                to="/login"
                className="inline-block rounded-xl bg-white/10 border border-white/20 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/20 transition cursor-pointer"
              >
                Return to Login
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  )
}

// -----------------------------
// Root App (Routes)
// -----------------------------
const SmartCanteenProApp = () => {
  return (
    <CartProvider>
      <Routes>
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <HomePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/restaurants/:restaurantId/menu"
          element={
            <ProtectedRoute>
              <RestaurantMenuPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cart"
          element={
            <ProtectedRoute>
              <CartPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute>
              <CheckoutPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/payment-success"
          element={
            <ProtectedRoute>
              <PaymentSuccessPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </CartProvider>
  )
}

// Note: main.jsx already wraps BrowserRouter; keep this export simple.
export default SmartCanteenProApp
