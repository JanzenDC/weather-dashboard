"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faLocationDot, 
  faSearch, 
  faThermometerHalf, 
  faTint, 
  faWind, 
  faEye,
  faCloudRain,
  faSun,
  faCloud,
  faCloudSun,
  faCloudMoon,
  faMoon,
  faSnowflake,
  faBolt,
  faSmog,
  faExclamationTriangle,
  faInfoCircle,
  faMap,
  faMapMarkerAlt
} from '@fortawesome/free-solid-svg-icons';
import dynamic from 'next/dynamic';

// Dynamically import the map component to avoid SSR issues
const WeatherMap = dynamic(() => import('./components/WeatherMap'), {
  ssr: false,
  loading: () => (
    <div className="h-96 w-full rounded-2xl bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <div className="text-gray-600 dark:text-gray-400 font-semibold">Loading Map...</div>
      </div>
    </div>
  )
});

type CurrentWeather = {
  name: string;
  dt: number;
  sys: { country: string };
  weather: { main: string; description: string; icon: string }[];
  main: { temp: number; humidity: number };
  wind: { speed: number };
  coord?: { lat: number; lon: number };
};

type ForecastListItem = {
  dt: number;
  dt_txt: string;
  main: { temp: number; humidity: number };
  weather: { main: string; description: string; icon: string }[];
  wind: { speed: number };
};

type ForecastResponse = {
  list: ForecastListItem[];
  city: { name: string; country: string };
};

const OPENWEATHER_BASE = "https://api.openweathermap.org/data/2.5";

function getIconUrl(iconCode: string) {
  return `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
}

function getWeatherIcon(weatherMain: string, iconCode: string) {
  // Map weather conditions to FontAwesome icons
  const iconMap: { [key: string]: any } = {
    'Clear': faSun,
    'Clouds': faCloud,
    'Rain': faCloudRain,
    'Snow': faSnowflake,
    'Thunderstorm': faBolt,
    'Drizzle': faCloudRain,
    'Mist': faSmog,
    'Fog': faSmog,
    'Haze': faSmog,
    'Dust': faSmog,
    'Sand': faSmog,
    'Ash': faSmog,
    'Squall': faWind,
    'Tornado': faWind
  };

  // Handle day/night variations for some conditions
  if (weatherMain === 'Clear' && iconCode.includes('n')) {
    return faMoon;
  }
  if (weatherMain === 'Clouds' && iconCode.includes('d')) {
    return faCloudSun;
  }
  if (weatherMain === 'Clouds' && iconCode.includes('n')) {
    return faCloudMoon;
  }

  return iconMap[weatherMain] || faCloud;
}

function getWeatherHoverClass(weatherMain: string): string {
  // Map weather conditions to hover effect classes
  const hoverMap: { [key: string]: string } = {
    'Clear': 'weather-clear',
    'Clouds': 'weather-clouds',
    'Rain': 'weather-rain',
    'Drizzle': 'weather-rain',
    'Snow': 'weather-snow',
    'Thunderstorm': 'weather-thunderstorm',
    'Mist': 'weather-mist',
    'Fog': 'weather-mist',
    'Haze': 'weather-mist',
    'Dust': 'weather-mist',
    'Sand': 'weather-mist',
    'Ash': 'weather-mist',
    'Squall': 'weather-thunderstorm',
    'Tornado': 'weather-thunderstorm'
  };

  return hoverMap[weatherMain] || 'weather-clear';
}

function getWeatherBackgroundClass(weatherMain: string): string {
  // Map weather conditions to background effect classes
  const bgMap: { [key: string]: string } = {
    'Clear': 'weather-bg-clear',
    'Clouds': 'weather-bg-clouds',
    'Rain': 'weather-bg-rain',
    'Drizzle': 'weather-bg-rain',
    'Snow': 'weather-bg-snow',
    'Thunderstorm': 'weather-bg-thunderstorm',
    'Mist': 'weather-bg-mist',
    'Fog': 'weather-bg-mist',
    'Haze': 'weather-bg-mist',
    'Dust': 'weather-bg-mist',
    'Sand': 'weather-bg-mist',
    'Ash': 'weather-bg-mist',
    'Squall': 'weather-bg-thunderstorm',
    'Tornado': 'weather-bg-thunderstorm'
  };

  return bgMap[weatherMain] || 'weather-bg-clear';
}

function formatDate(ts: number) {
  return new Date(ts * 1000).toLocaleString(undefined, {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Home() {
  const [city, setCity] = useState("");
  const [query, setQuery] = useState("");
  const [units, setUnits] = useState<"metric" | "imperial">("metric");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<CurrentWeather | null>(null);
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [locationStatus, setLocationStatus] = useState<string>("");

  const apiKey = useMemo(() => process.env.NEXT_PUBLIC_OPENWEATHER_API_KEY, []);

  // Default location configuration
  const DEFAULT_LOCATION = "New York";

  // Function to get user's current location
  const getCurrentLocation = (): Promise<{ lat: number; lon: number }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this browser"));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            lat: position.coords.latitude,
            lon: position.coords.longitude,
          });
        },
        (error) => {
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000, // 5 minutes
        }
      );
    });
  };

  // Function to reverse geocode coordinates to city name
  const reverseGeocode = async (lat: number, lon: number): Promise<string> => {
    if (!apiKey) throw new Error("API key not available");
    
    const response = await fetch(
      `${OPENWEATHER_BASE}/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`
    );
    
    if (!response.ok) {
      throw new Error("Failed to get location name");
    }
    
    const data = await response.json();
    return data.name;
  };

  useEffect(() => {
    const initializeLocation = async () => {
      const cached = localStorage.getItem("weatherwise:lastCity");
      const cachedUnits = localStorage.getItem("weatherwise:units") as
        | "metric"
        | "imperial"
        | null;
      
      if (cachedUnits) setUnits(cachedUnits);

      // If we have a cached city, use it
      if (cached) {
        setQuery(cached);
        if (apiKey) {
          fetchAll(cached, cachedUnits || "metric");
        }
        return;
      }

      // Try to get current location
      if (apiKey) {
        try {
          setLocationStatus("Detecting your location...");
          const { lat, lon } = await getCurrentLocation();
          const cityName = await reverseGeocode(lat, lon);
          setQuery(cityName);
          setLocationStatus(`Found: ${cityName}`);
          fetchAll(cityName, cachedUnits || "metric");
        } catch (error) {
          console.warn("Location detection failed:", error);
          setLocationStatus(`Using default location: ${DEFAULT_LOCATION}`);
          setQuery(DEFAULT_LOCATION);
          fetchAll(DEFAULT_LOCATION, cachedUnits || "metric");
        }
      }
    };

    initializeLocation();
  }, [apiKey]);

  useEffect(() => {
    localStorage.setItem("weatherwise:units", units);
    if (city && apiKey) {
      // refresh when units change
      fetchAll(city, units);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units]);

  async function fetchAll(targetCity: string, targetUnits: "metric" | "imperial") {
    if (!apiKey) {
      setError("Missing API key. Set NEXT_PUBLIC_OPENWEATHER_API_KEY in .env.local");
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const [currentRes, forecastRes] = await Promise.all([
        fetch(
          `${OPENWEATHER_BASE}/weather?q=${encodeURIComponent(
            targetCity
          )}&appid=${apiKey}&units=${targetUnits}`
        ),
        fetch(
          `${OPENWEATHER_BASE}/forecast?q=${encodeURIComponent(
            targetCity
          )}&appid=${apiKey}&units=${targetUnits}`
        ),
      ]);

      if (!currentRes.ok) {
        const msg = currentRes.status === 404 ? "City not found" : "Failed to fetch weather";
        throw new Error(msg);
      }
      if (!forecastRes.ok) {
        throw new Error("Failed to fetch forecast");
      }

      const currentJson = (await currentRes.json()) as CurrentWeather;
      const forecastJson = (await forecastRes.json()) as ForecastResponse;

      setCurrent(currentJson);
      setForecast(forecastJson);
      setCity(currentJson.name);
      localStorage.setItem("weatherwise:lastCity", currentJson.name);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Unexpected error";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim()) {
      fetchAll(query.trim(), units);
    }
  }

  // no local API key UI; rely solely on env var

  const daily = useMemo(() => {
    if (!forecast?.list?.length) return [] as ForecastListItem[];
    const byDate = new Map<string, ForecastListItem>();
    for (const item of forecast.list) {
      const dateKey = item.dt_txt.split(" ")[0];
      const hour = item.dt_txt.split(" ")[1];
      const existing = byDate.get(dateKey);
      // prefer 12:00:00 entries, else keep the first we see
      if (!existing || hour === "12:00:00") {
        byDate.set(dateKey, item);
      }
    }
    const days = Array.from(byDate.entries())
      .slice(0, 5)
      .map(([, item]) => item);
    return days;
  }, [forecast]);

  const unitSymbol = units === "metric" ? "°C" : "°F";
  const windUnit = units === "metric" ? "m/s" : "mph";

  return (
    <div className={`min-h-screen p-6 sm:p-10 ${current ? getWeatherBackgroundClass(current.weather[0].main) : 'bg-linear-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900'}`}>
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-8 sm:mb-12 flex flex-col sm:flex-row sm:items-end gap-6">
          <div className="flex-1">
            <h1 className="text-5xl sm:text-6xl font-black tracking-tight bg-linear-to-r from-blue-700 to-purple-700 bg-clip-text text-transparent drop-shadow-lg">
              WeatherWise
            </h1>
            <p className="text-xl text-gray-800 dark:text-gray-200 mt-3 font-semibold drop-shadow-sm">Real-time weather and 5-day forecast</p>
          </div>
          <div className="flex items-center gap-3 self-stretch sm:self-auto">
            <button
              className={`px-5 py-4 rounded-lg border-2 font-bold text-base shadow-xl transition-all duration-200 ${
                units === "metric" 
                  ? "border-blue-600 bg-blue-600 text-white shadow-blue-300 dark:shadow-blue-800/50 drop-shadow-lg" 
                  : "border-gray-400 dark:border-gray-500 bg-white/95 dark:bg-gray-800/95 text-gray-800 dark:text-gray-200 hover:border-blue-400 dark:hover:border-blue-400 drop-shadow-md"
              }`}
              onClick={() => setUnits("metric")}
            >
              Metric °C
            </button>
            <button
              className={`px-5 py-4 rounded-lg border-2 font-bold text-base shadow-xl transition-all duration-200 ${
                units === "imperial" 
                  ? "border-blue-600 bg-blue-600 text-white shadow-blue-300 dark:shadow-blue-800/50 drop-shadow-lg" 
                  : "border-gray-400 dark:border-gray-500 bg-white/95 dark:bg-gray-800/95 text-gray-800 dark:text-gray-200 hover:border-blue-400 dark:hover:border-blue-400 drop-shadow-md"
              }`}
              onClick={() => setUnits("imperial")}
            >
              Imperial °F
            </button>
          </div>
        </header>

        {/* Map Interface */}
        <div className="mb-8 sm:mb-10">
          <div className="flex items-center gap-3 mb-4">
            <FontAwesomeIcon icon={faMap} className="text-2xl text-blue-600 dark:text-blue-400" />
            <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-200">Interactive Weather Map</h2>
          </div>
          <WeatherMap
            onWeatherSelect={(weather) => {
              setCurrent(weather);
              setCity(weather.name);
              setQuery(weather.name);
              localStorage.setItem("weatherwise:lastCity", weather.name);
            }}
            onLocationSelect={(lat, lon) => {
              setLocationStatus(`Selected: ${lat.toFixed(4)}, ${lon.toFixed(4)}`);
            }}
            units={units}
            apiKey={apiKey || ""}
          />
        </div>

        {/* Quick Location Buttons */}
        <div className="mb-6 flex flex-wrap gap-3">
          <button
            onClick={async () => {
              try {
                setLocationStatus("Detecting your location...");
                const { lat, lon } = await getCurrentLocation();
                const cityName = await reverseGeocode(lat, lon);
                setQuery(cityName);
                setLocationStatus(`Found: ${cityName}`);
                fetchAll(cityName, units);
              } catch (error) {
                console.warn("Location detection failed:", error);
                setLocationStatus("Location detection failed");
              }
            }}
            className="rounded-xl px-6 py-3 font-bold text-base bg-linear-to-r from-green-600 to-emerald-700 text-white shadow-xl hover:from-green-700 hover:to-emerald-800 transform hover:scale-105 transition-all duration-200 flex items-center gap-2 drop-shadow-lg"
          >
            <FontAwesomeIcon icon={faLocationDot} className="text-lg" />
            My Location
          </button>
          
          <button
            onClick={() => {
              setQuery("New York");
              fetchAll("New York", units);
            }}
            className="rounded-xl px-6 py-3 font-bold text-base bg-linear-to-r from-blue-600 to-indigo-700 text-white shadow-xl hover:from-blue-700 hover:to-indigo-800 transform hover:scale-105 transition-all duration-200 flex items-center gap-2 drop-shadow-lg"
          >
            <FontAwesomeIcon icon={faMapMarkerAlt} className="text-lg" />
            New York
          </button>
          
          <button
            onClick={() => {
              setQuery("London");
              fetchAll("London", units);
            }}
            className="rounded-xl px-6 py-3 font-bold text-base bg-linear-to-r from-purple-600 to-pink-700 text-white shadow-xl hover:from-purple-700 hover:to-pink-800 transform hover:scale-105 transition-all duration-200 flex items-center gap-2 drop-shadow-lg"
          >
            <FontAwesomeIcon icon={faMapMarkerAlt} className="text-lg" />
            London
          </button>
          
          <button
            onClick={() => {
              setQuery("Tokyo");
              fetchAll("Tokyo", units);
            }}
            className="rounded-xl px-6 py-3 font-bold text-base bg-linear-to-r from-red-600 to-orange-700 text-white shadow-xl hover:from-red-700 hover:to-orange-800 transform hover:scale-105 transition-all duration-200 flex items-center gap-2 drop-shadow-lg"
          >
            <FontAwesomeIcon icon={faMapMarkerAlt} className="text-lg" />
            Tokyo
          </button>
        </div>

        {locationStatus && (
          <div className="mb-6 p-6 rounded-xl bg-blue-100 dark:bg-blue-900/30 border-2 border-blue-300 dark:border-blue-700 shadow-xl">
            <div className="flex items-center gap-3 text-blue-800 dark:text-blue-200 font-bold text-lg drop-shadow-sm">
              <FontAwesomeIcon icon={faInfoCircle} className="text-xl" />
              {locationStatus}
            </div>
          </div>
        )}

        {error && (
          <div className="mb-8 p-6 rounded-xl bg-red-100 dark:bg-red-900/30 border-2 border-red-300 dark:border-red-700 shadow-xl">
            <div className="flex items-center gap-3 text-red-800 dark:text-red-200 font-bold text-lg drop-shadow-sm">
              <FontAwesomeIcon icon={faExclamationTriangle} className="text-xl" />
              {error}
            </div>
          </div>
        )}

        {current && (
          <section className="mb-10 grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className={`rounded-2xl border-2 border-gray-200 dark:border-gray-700 bg-white/95 dark:bg-gray-800/95 backdrop-blur p-8 flex items-center gap-6 shadow-2xl hover:shadow-3xl transition-all duration-300 ${getWeatherHoverClass(current.weather[0].main)}`}>
              <div className="shrink-0">
                <Image
                  src={getIconUrl(current.weather[0].icon)}
                  alt={current.weather[0].description}
                  width={100}
                  height={100}
                  priority
                  className="drop-shadow-lg"
                />
              </div>
              <div className="flex-1">
                <h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 mb-3 drop-shadow-sm">
                  {current.name}, {current.sys.country}
                </h2>
                <p className="text-gray-700 dark:text-gray-300 text-base mb-4 font-semibold drop-shadow-sm">Updated {formatDate(current.dt)}</p>
                <div className="text-6xl font-black text-gray-900 dark:text-gray-100 drop-shadow-lg">
                  {Math.round(current.main.temp)}{unitSymbol}
                </div>
                <div className="text-xl text-gray-700 dark:text-gray-300 capitalize font-bold drop-shadow-sm">
                  {current.weather[0].description}
                </div>
              </div>
            </div>

            <div className={`rounded-2xl border-2 border-gray-200 dark:border-gray-700 bg-white/95 dark:bg-gray-800/95 backdrop-blur p-8 grid grid-cols-2 gap-6 shadow-2xl hover:shadow-3xl transition-all duration-300 ${getWeatherHoverClass(current.weather[0].main)}`}>
              <div className={`text-center p-5 rounded-xl bg-blue-100 dark:bg-blue-900/30 hover:bg-blue-200 dark:hover:bg-blue-800/40 transition-all duration-300 ${getWeatherHoverClass(current.weather[0].main)}`}>
                <FontAwesomeIcon icon={getWeatherIcon(current.weather[0].main, current.weather[0].icon)} className="text-3xl text-blue-700 dark:text-blue-300 mb-3 drop-shadow-lg" />
                <div className="text-base font-bold text-gray-700 dark:text-gray-300 mb-2 drop-shadow-sm">Condition</div>
                <div className="text-2xl font-black text-gray-900 dark:text-gray-100 drop-shadow-sm">{current.weather[0].main}</div>
              </div>
              <div className={`text-center p-5 rounded-xl bg-green-100 dark:bg-green-900/30 hover:bg-green-200 dark:hover:bg-green-800/40 transition-all duration-300 ${getWeatherHoverClass(current.weather[0].main)}`}>
                <FontAwesomeIcon icon={faTint} className="text-3xl text-green-700 dark:text-green-300 mb-3 drop-shadow-lg" />
                <div className="text-base font-bold text-gray-700 dark:text-gray-300 mb-2 drop-shadow-sm">Humidity</div>
                <div className="text-2xl font-black text-gray-900 dark:text-gray-100 drop-shadow-sm">{current.main.humidity}%</div>
              </div>
              <div className={`text-center p-5 rounded-xl bg-purple-100 dark:bg-purple-900/30 hover:bg-purple-200 dark:hover:bg-purple-800/40 transition-all duration-300 ${getWeatherHoverClass(current.weather[0].main)}`}>
                <FontAwesomeIcon icon={faWind} className="text-3xl text-purple-700 dark:text-purple-300 mb-3 drop-shadow-lg" />
                <div className="text-base font-bold text-gray-700 dark:text-gray-300 mb-2 drop-shadow-sm">Wind</div>
                <div className="text-2xl font-black text-gray-900 dark:text-gray-100 drop-shadow-sm">{Math.round(current.wind.speed)} {windUnit}</div>
              </div>
              <div className={`text-center p-5 rounded-xl bg-orange-100 dark:bg-orange-900/30 hover:bg-orange-200 dark:hover:bg-orange-800/40 transition-all duration-300 ${getWeatherHoverClass(current.weather[0].main)}`}>
                <FontAwesomeIcon icon={faThermometerHalf} className="text-3xl text-orange-700 dark:text-orange-300 mb-3 drop-shadow-lg" />
                <div className="text-base font-bold text-gray-700 dark:text-gray-300 mb-2 drop-shadow-sm">Feels Like</div>
                <div className="text-2xl font-black text-gray-900 dark:text-gray-100 drop-shadow-sm">{Math.round(current.main.temp)}{unitSymbol}</div>
              </div>
            </div>
          </section>
        )}

        {daily.length > 0 && (
          <section className="mb-12">
            <h3 className="text-3xl font-black text-gray-900 dark:text-gray-100 mb-10 text-center drop-shadow-lg">5-Day Forecast</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
              {daily.map((d) => (
                <div
                  key={d.dt}
                  className={`rounded-2xl border-2 border-gray-200 dark:border-gray-700 bg-white/95 dark:bg-gray-800/95 backdrop-blur p-6 flex flex-col items-center text-center shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105 ${getWeatherHoverClass(d.weather[0].main)}`}
                >
                  <div className="text-xl font-black text-gray-800 dark:text-gray-200 mb-4 drop-shadow-sm">
                    {new Date(d.dt * 1000).toLocaleDateString(undefined, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </div>
                  <div className="mb-5">
                    <FontAwesomeIcon 
                      icon={getWeatherIcon(d.weather[0].main, d.weather[0].icon)} 
                      className="text-7xl text-blue-600 dark:text-blue-400 drop-shadow-xl" 
                    />
                  </div>
                  <div className="text-4xl font-black text-gray-900 dark:text-gray-100 mb-3 drop-shadow-lg">
                    {Math.round(d.main.temp)}{unitSymbol}
                  </div>
                  <div className="text-base font-bold text-gray-700 dark:text-gray-300 mb-4 capitalize drop-shadow-sm">
                    {d.weather[0].main}
                  </div>
                  <div className="w-full space-y-3">
                    <div className="flex items-center justify-between text-sm text-gray-700 dark:text-gray-300">
                      <FontAwesomeIcon icon={faTint} className="text-base text-green-600 dark:text-green-400 drop-shadow-sm" />
                      <span className="font-bold">{d.main.humidity}%</span>
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-700 dark:text-gray-300">
                      <FontAwesomeIcon icon={faWind} className="text-base text-purple-600 dark:text-purple-400 drop-shadow-sm" />
                      <span className="font-bold">{Math.round(d.wind.speed)} {windUnit}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {!current && !loading && !error && (
          <div className="text-center py-20">
            <FontAwesomeIcon icon={faSun} className="text-9xl text-yellow-500 dark:text-yellow-400 mb-8 drop-shadow-2xl" />
            <div className="text-2xl text-gray-800 dark:text-gray-200 font-bold mb-4 drop-shadow-lg">
              Search for a city to get started
            </div>
            <div className="text-lg text-gray-700 dark:text-gray-300 font-semibold drop-shadow-sm">
              Or use the "My Location" button to detect your current location
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
