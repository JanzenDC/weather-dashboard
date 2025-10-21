"use client";

import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import { Icon } from 'leaflet';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCloud } from '@fortawesome/free-solid-svg-icons';
import 'leaflet/dist/leaflet.css';

// Fix for default markers in react-leaflet
delete (Icon.Default.prototype as any)._getIconUrl;
Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

type WeatherData = {
  name: string;
  dt: number;
  sys: { country: string };
  weather: { main: string; description: string; icon: string }[];
  main: { temp: number; humidity: number };
  wind: { speed: number };
  coord: { lat: number; lon: number };
};

type WeatherMapProps = {
  onWeatherSelect: (weather: WeatherData) => void;
  onLocationSelect: (lat: number, lon: number) => void;
  units: 'metric' | 'imperial';
  apiKey: string;
};

// Custom marker component for weather pins
function WeatherMarker({ weather, onClick, units }: { weather: WeatherData; onClick: () => void; units: 'metric' | 'imperial' }) {
  const getWeatherEmoji = (weatherMain: string, iconCode: string) => {
    const emojiMap: { [key: string]: string } = {
      'Clear': iconCode.includes('n') ? '🌙' : '☀️',
      'Clouds': iconCode.includes('d') ? '⛅' : '☁️',
      'Rain': '🌧️',
      'Snow': '❄️',
      'Thunderstorm': '⛈️',
      'Drizzle': '🌦️',
      'Mist': '🌫️',
      'Fog': '🌫️',
      'Haze': '🌫️',
      'Dust': '🌪️',
      'Sand': '🌪️',
      'Ash': '🌋',
      'Squall': '💨',
      'Tornado': '🌪️',
    };
    return emojiMap[weatherMain] || '🌤️';
  };

  const getWeatherColor = (weatherMain: string) => {
    const colorMap: { [key: string]: string } = {
      'Clear': '#fbbf24', // yellow
      'Clouds': '#6b7280', // gray
      'Rain': '#3b82f6', // blue
      'Snow': '#e5e7eb', // light gray
      'Thunderstorm': '#8b5cf6', // purple
      'Drizzle': '#60a5fa', // light blue
      'Mist': '#9ca3af', // gray
      'Fog': '#9ca3af', // gray
      'Haze': '#9ca3af', // gray
    };
    return colorMap[weatherMain] || '#6b7280';
  };

  const weatherEmoji = getWeatherEmoji(weather.weather[0].main, weather.weather[0].icon);
  const weatherColor = getWeatherColor(weather.weather[0].main);

  // Use a simpler approach with proper Unicode handling
  const customIcon = new Icon({
    iconUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`
      <svg width="50" height="50" viewBox="0 0 50 50" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="2" dy="2" stdDeviation="3" flood-color="rgba(0,0,0,0.3)"/>
          </filter>
        </defs>
        <circle cx="25" cy="25" r="22" fill="${weatherColor}" stroke="white" stroke-width="3" filter="url(#shadow)"/>
        <text x="25" y="20" text-anchor="middle" font-size="18" font-family="Arial, sans-serif">${weatherEmoji}</text>
        <text x="25" y="35" text-anchor="middle" fill="white" font-size="12" font-weight="bold" font-family="Arial, sans-serif">
          ${Math.round(weather.main.temp)}°
        </text>
      </svg>
    `)}`,
    iconSize: [50, 50],
    iconAnchor: [25, 25],
    popupAnchor: [0, -25],
  });

  return (
    <Marker 
      position={[weather.coord.lat, weather.coord.lon]} 
      icon={customIcon} 
      eventHandlers={{ 
        click: (e) => {
          e.originalEvent.stopPropagation();
          onClick();
        }
      }}
    >
      <Popup className="weather-popup" closeButton={true} autoClose={false}>
        <div className="p-3 text-center min-w-[200px]">
          <div className="font-bold text-lg text-gray-800 dark:text-gray-200 mb-2">
            {weather.name}, {weather.sys.country}
          </div>
          <div className="text-3xl font-black text-gray-900 dark:text-gray-100 mb-2">
            {Math.round(weather.main.temp)}°{units === 'metric' ? 'C' : 'F'}
          </div>
          <div className="text-sm text-gray-600 dark:text-gray-400 capitalize mb-3">
            {weather.weather[0].description}
          </div>
          <div className="flex justify-center mb-3">
            <span className="text-4xl">{weatherEmoji}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-gray-100 dark:bg-gray-700 p-2 rounded">
              <div className="font-semibold">Humidity</div>
              <div>{weather.main.humidity}%</div>
            </div>
            <div className="bg-gray-100 dark:bg-gray-700 p-2 rounded">
              <div className="font-semibold">Wind</div>
              <div>{Math.round(weather.wind.speed)} {units === 'metric' ? 'm/s' : 'mph'}</div>
            </div>
          </div>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onClick();
            }}
            className="mt-3 w-full bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded transition-colors"
          >
            View Details
          </button>
        </div>
      </Popup>
    </Marker>
  );
}

// Map click handler component
function MapClickHandler({ onLocationSelect }: { onLocationSelect: (lat: number, lon: number) => void }) {
  useMapEvents({
    click: (e) => {
      // Only handle clicks on the map itself, not on markers
      if (e.originalEvent.target && (e.originalEvent.target as HTMLElement).classList.contains('leaflet-interactive')) {
        return;
      }
      const { lat, lng } = e.latlng;
      onLocationSelect(lat, lng);
    },
  });
  return null;
}

export default function WeatherMap({ onWeatherSelect, onLocationSelect, units, apiKey }: WeatherMapProps) {
  const [weatherData, setWeatherData] = useState<WeatherData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch weather data for a specific location
  const fetchWeatherForLocation = async (lat: number, lon: number) => {
    if (!apiKey) {
      setError("API key not available");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      console.log('Fetching weather for:', lat, lon);

      const response = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=${units}`
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Weather API error:', response.status, errorText);
        throw new Error(`Failed to fetch weather data: ${response.status}`);
      }

      const weather = await response.json();
      console.log('Weather data received:', weather);
      
      const weatherWithCoords = { ...weather, coord: { lat, lon } };
      
      // Add to existing weather data (limit to 10 locations)
      setWeatherData(prev => {
        const filtered = prev.filter(w => 
          Math.abs(w.coord.lat - lat) > 0.01 || Math.abs(w.coord.lon - lon) > 0.01
        );
        return [weatherWithCoords, ...filtered].slice(0, 10);
      });

      onWeatherSelect(weatherWithCoords);
    } catch (err) {
      console.error('Weather fetch error:', err);
      setError(err instanceof Error ? err.message : "Failed to fetch weather");
    } finally {
      setLoading(false);
    }
  };

  // Handle map clicks
  const handleMapClick = (lat: number, lon: number) => {
    onLocationSelect(lat, lon);
    fetchWeatherForLocation(lat, lon);
  };

  // Handle marker clicks
  const handleMarkerClick = (weather: WeatherData) => {
    console.log('Marker clicked:', weather);
    onWeatherSelect(weather);
  };

  return (
    <div className="relative">
      <div className="h-96 w-full rounded-2xl overflow-hidden shadow-2xl border-2 border-gray-200 dark:border-gray-700">
        <MapContainer
          center={[20, 0]}
          zoom={2}
          style={{ height: '100%', width: '100%' }}
          className="z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onLocationSelect={handleMapClick} />
          
          {weatherData.map((weather, index) => (
            <WeatherMarker
              key={`${weather.coord.lat}-${weather.coord.lon}-${index}`}
              weather={weather}
              onClick={() => handleMarkerClick(weather)}
              units={units}
            />
          ))}
        </MapContainer>
      </div>

      {/* Map controls */}
      <div className="absolute top-4 left-4 z-10 bg-white/90 dark:bg-gray-800/90 backdrop-blur rounded-lg p-3 shadow-lg">
        <div className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          Click anywhere on the map to check weather
        </div>
        <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          {weatherData.length} location{weatherData.length !== 1 ? 's' : ''} marked
        </div>
      </div>

      {/* Loading indicator */}
      {loading && (
        <div className="absolute top-4 right-4 z-10 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg">
          <div className="flex items-center gap-2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
            Loading weather...
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="absolute bottom-4 left-4 right-4 z-10 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg">
          <div className="flex items-center gap-2">
            <FontAwesomeIcon icon={faCloud} />
            {error}
          </div>
        </div>
      )}
    </div>
  );
}
