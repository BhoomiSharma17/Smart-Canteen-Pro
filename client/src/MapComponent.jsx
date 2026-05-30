import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

// Fix for default marker icon in Leaflet with webpack
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
})

// Custom restaurant icon
const restaurantIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
})

// User location icon
const userIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
})

// Component to handle map bounds and user location
const MapController = ({ userLocation, restaurantLocation }) => {
  const map = useMap()

  useEffect(() => {
    if (userLocation && restaurantLocation) {
      const bounds = L.latLngBounds([userLocation, restaurantLocation])
      map.fitBounds(bounds, { padding: [50, 50] })
    } else if (restaurantLocation) {
      map.setView(restaurantLocation, 15)
    }
  }, [userLocation, restaurantLocation, map])

  return null
}

const MapComponent = ({ restaurant, height = '400px' }) => {
  const [userLocation, setUserLocation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mapKey, setMapKey] = useState(0)

  // Default coordinates for major Indian cities (fallback)
  const cityCoordinates = {
    'Mumbai': [19.0760, 72.8777],
    'Delhi': [28.6139, 77.2090],
    'Bangalore': [12.9716, 77.5946],
    'Chennai': [13.0827, 80.2707],
    'Kolkata': [22.5726, 88.3639],
    'Hyderabad': [17.3850, 78.4867],
    'Pune': [18.5204, 73.8567],
    'Ahmedabad': [23.0225, 72.5714]
  }

  // Get restaurant coordinates (use city center as fallback)
  const getRestaurantCoordinates = () => {
    if (restaurant?.coordinates) {
      return restaurant.coordinates
    }
    
    // Use city center as fallback based on location
    const cityName = restaurant?.location?.split(',')[0]?.trim()
    return cityCoordinates[cityName] || cityCoordinates['Mumbai'] // Default to Mumbai
  }

  const restaurantLocation = getRestaurantCoordinates()

  // Get user's current location
  const getUserLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser')
      setLoading(false)
      return
    }

    setLoading(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords
        setUserLocation([latitude, longitude])
        setLoading(false)
        setError('')
      },
      (error) => {
        setError('Unable to get your location. Please enable location services.')
        setLoading(false)
        console.error('Geolocation error:', error)
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
      }
    )
  }

  // Open navigation in external app
  const openNavigation = () => {
    const [lat, lon] = restaurantLocation
    const url = userLocation
      ? `https://www.google.com/maps/dir/${userLocation[0]},${userLocation[1]}/${lat},${lon}`
      : `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`
    
    window.open(url, '_blank')
  }

  // Get user location on component mount
  useEffect(() => {
    getUserLocation()
  }, [])

  // Force map re-render when location changes
  useEffect(() => {
    setMapKey(prev => prev + 1)
  }, [userLocation])

  return (
    <div className="w-full">
      {/* Navigation Button */}
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-800">Restaurant Location</h3>
        <button
          onClick={openNavigation}
          className="rounded-lg bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow hover:brightness-110 transition-all duration-200 flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
          </svg>
          Navigate
        </button>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="flex items-center justify-center h-64 bg-slate-100 rounded-lg">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
            <p className="text-sm text-slate-600">Getting your location...</p>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 mb-4">
          <p className="text-sm text-orange-700">{error}</p>
          <button
            onClick={getUserLocation}
            className="mt-2 text-xs font-semibold text-orange-600 hover:text-orange-700 underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Map */}
      <div 
        className="rounded-lg overflow-hidden border border-slate-200 shadow-sm"
        style={{ height, minHeight: '300px' }}
      >
        {!loading && (
          <MapContainer
            key={mapKey}
            center={restaurantLocation}
            zoom={15}
            style={{ height: '100%', width: '100%' }}
            scrollWheelZoom={false}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            
            {/* Restaurant Marker */}
            <Marker position={restaurantLocation} icon={restaurantIcon}>
              <Popup>
                <div className="text-center">
                  <h4 className="font-semibold text-slate-800">{restaurant?.name}</h4>
                  <p className="text-sm text-slate-600 mt-1">{restaurant?.location}</p>
                  <button
                    onClick={openNavigation}
                    className="mt-2 text-xs bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600 transition-colors"
                  >
                    Get Directions
                  </button>
                </div>
              </Popup>
            </Marker>

            {/* User Location Marker */}
            {userLocation && (
              <Marker position={userLocation} icon={userIcon}>
                <Popup>
                  <div className="text-center">
                    <h4 className="font-semibold text-slate-800">Your Location</h4>
                    <p className="text-xs text-slate-600 mt-1">
                      {userLocation[0].toFixed(4)}, {userLocation[1].toFixed(4)}
                    </p>
                  </div>
                </Popup>
              </Marker>
            )}

            {/* Map Controller */}
            <MapController 
              userLocation={userLocation} 
              restaurantLocation={restaurantLocation} 
            />
          </MapContainer>
        )}
      </div>

      {/* Location Info */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div className="bg-red-50 rounded-lg p-3">
          <p className="font-semibold text-red-700 mb-1">Restaurant</p>
          <p className="text-slate-600">{restaurant?.name}</p>
          <p className="text-xs text-slate-500">{restaurant?.location}</p>
        </div>
        {userLocation && (
          <div className="bg-blue-50 rounded-lg p-3">
            <p className="font-semibold text-blue-700 mb-1">Your Location</p>
            <p className="text-slate-600 text-xs">
              {userLocation[0].toFixed(4)}, {userLocation[1].toFixed(4)}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default MapComponent
