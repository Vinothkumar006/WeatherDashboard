
/* =====================================================
   ATMOSPHERE WEATHER INTELLIGENCE
   OpenWeatherMap API Integration
===================================================== */

// STEP 1: Paste your NEW API key here.
// This is the ONLY place you need to paste it.
const API_KEY = "e1a3855a9434899ce70b6bf5785dc816";

const BASE_URL = "https://api.openweathermap.org/data/2.5";

// Global variables
let currentWeather = null;
let forecastData = null;
let currentUnit = "C";
let currentCity = "Chennai";
let activeRequest = 0;


// =====================================================
// INITIALIZATION
// =====================================================

document.addEventListener("DOMContentLoaded", () => {

    // Initialize icons if Lucide is available
    if (window.lucide) {
        lucide.createIcons();
    }

    setupNavigation();
    setupQuickCities();
    setupSearch();
    setupLocation();
    setupRefresh();
    setupTemperatureToggle();
    setupBackToTop();

    updateDate();

    // Load default city
    getWeatherByCity("Chennai");
});


// =====================================================
// API REQUEST
// =====================================================

async function fetchWeatherAPI(url) {

    const response = await fetch(url);

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("Invalid response from weather server.");
    }

    if (!response.ok) {

        if (response.status === 401) {
            throw new Error(
                data.message ||
                "API key is invalid or this API is not available in your subscription."
            );
        }

        if (response.status === 404) {
            throw new Error("City not found. Check the city name.");
        }

        if (response.status === 429) {
            throw new Error("API request limit reached. Try again later.");
        }

        throw new Error(
            data.message || `Weather API error: ${response.status}`
        );
    }

    return data;
}


// =====================================================
// FETCH CURRENT WEATHER AND FORECAST
// =====================================================

function createWeatherURL(type, city, latitude, longitude) {

    let locationQuery;

    if (latitude !== null && longitude !== null) {

        locationQuery =
            `lat=${latitude}&lon=${longitude}`;

    } else {

        locationQuery =
            `q=${encodeURIComponent(city)}`;

    }

    return `${BASE_URL}/${type}?${locationQuery}&appid=${API_KEY}&units=metric`;
}


async function fetchWeather(latitude, longitude, city) {

    // First request: Current weather
    const weatherURL = createWeatherURL(
        "weather",
        city,
        latitude,
        longitude
    );

    const weather = await fetchWeatherAPI(weatherURL);

    // Second request: Forecast
    const forecastURL = createWeatherURL(
        "forecast",
        city,
        latitude,
        longitude
    );

    let forecast = null;
    let forecastError = null;

    // Forecast failure should NOT block current weather
    try {

        forecast = await fetchWeatherAPI(forecastURL);

    } catch (error) {

        console.error("Forecast API Error:", error);

        forecastError = error.message;
    }

    return {
        weather,
        forecast,
        forecastError
    };
}


// =====================================================
// LOAD WEATHER BY CITY
// =====================================================

async function getWeatherByCity(city) {

    city = String(city || "").trim();

    if (!city) {
        showMessage("Please enter a city name.");
        return;
    }

    if (
        !API_KEY ||
        API_KEY === "PASTE_YOUR_NEW_API_KEY_HERE"
    ) {

        showMessage("Please add your OpenWeatherMap API key.");
        return;
    }

    const requestId = ++activeRequest;

    showLoading(true);
    clearMessage();

    try {

        const result = await fetchWeather(
            null,
            null,
            city
        );

        if (requestId !== activeRequest) return;

        currentWeather = result.weather;
        forecastData = result.forecast;
        currentCity = result.weather.name;

        // Display current weather
        renderWeather();

        // Display forecast if available
        renderHourlyForecast();
        renderDailyForecast();

        // Display summary
        renderWeatherSummary();

        // Update search input
        const cityInput = document.getElementById("cityInput");

        if (cityInput) {
            cityInput.value = currentCity;
        }

        updateServiceStatus("Connected");

        if (result.forecastError) {

            showMessage(
                "Current weather loaded. Forecast unavailable: " +
                result.forecastError
            );

        } else {

            showMessage("Weather updated successfully.", true);

        }

    } catch (error) {

        if (requestId !== activeRequest) return;

        console.error("Weather Error:", error);

        showMessage(error.message);

        updateServiceStatus("Check API");

    } finally {

        if (requestId === activeRequest) {
            showLoading(false);
        }
    }
}


// =====================================================
// CURRENT WEATHER DISPLAY
// =====================================================

function renderWeather() {

    if (!currentWeather) return;

    const data = currentWeather;
    const condition = data.weather[0];

    setText(
        "cityName",
        `${data.name}, ${data.sys.country}`
    );

    setText("countryName", data.sys.country);

    const temperature = convertTemperature(data.main.temp);

    const temperatureElement =
        document.getElementById("temperature");

    if (temperatureElement) {

        temperatureElement.innerHTML =
            `${temperature}<span>°${currentUnit}</span>`;
    }

    setText(
        "feelsLike",
        `${convertTemperature(data.main.feels_like)}°${currentUnit}`
    );

    setText(
        "description",
        capitalize(condition.description)
    );

    const weatherIcon =
        document.getElementById("weatherIcon");

    if (weatherIcon) {

        weatherIcon.src =
            `https://openweathermap.org/img/wn/${condition.icon}@4x.png`;

        weatherIcon.alt = condition.description;
    }

    setText("humidity", `${data.main.humidity}%`);

    const humidityBar =
        document.getElementById("humidityBar");

    if (humidityBar) {
        humidityBar.style.width = `${data.main.humidity}%`;
    }

    setText(
        "wind",
        `${data.wind.speed.toFixed(1)} m/s`
    );

    setText(
        "windDirection",
        `Direction: ${getWindDirection(data.wind.deg || 0)}`
    );

    setText(
        "visibility",
        `${(data.visibility / 1000).toFixed(1)} km`
    );

    setText(
        "pressure",
        `${data.main.pressure} hPa`
    );

    setText(
        "cloudiness",
        `${data.clouds.all}% clouds`
    );

    setText(
        "sunrise",
        formatLocalTime(data.sys.sunrise, data.timezone)
    );

    setText(
        "sunset",
        formatLocalTime(data.sys.sunset, data.timezone)
    );

    setText(
        "localTime",
        formatLocalTime(data.dt, data.timezone)
    );

    // Hero background
    updateWeatherBackground(
        condition.main,
        condition.icon
    );

    // Current date
    updateDate(data.timezone);
}


// =====================================================
// TEMPERATURE CONVERSION
// =====================================================

function convertTemperature(celsius) {

    if (currentUnit === "F") {
        return Math.round((celsius * 9 / 5) + 32);
    }

    return Math.round(celsius);
}


// =====================================================
// CELSIUS / FAHRENHEIT
// =====================================================

function setupTemperatureToggle() {

    const unitToggle = document.getElementById("unitToggle");

    if (unitToggle) {

        unitToggle.addEventListener("click", () => {

            currentUnit =
                currentUnit === "C" ? "F" : "C";

            const unitC = document.getElementById("unitC");
            const unitF = document.getElementById("unitF");

            if (unitC) {
                unitC.classList.toggle(
                    "unit-active",
                    currentUnit === "C"
                );
            }

            if (unitF) {
                unitF.classList.toggle(
                    "unit-active",
                    currentUnit === "F"
                );
            }

            renderWeather();
            renderHourlyForecast();
            renderDailyForecast();
            renderWeatherSummary();

        });
    }
}


// =====================================================
// WIND DIRECTION
// =====================================================

function getWindDirection(degrees) {

    const directions = [
        "North",
        "North-East",
        "East",
        "South-East",
        "South",
        "South-West",
        "West",
        "North-West"
    ];

    return directions[
        Math.round(degrees / 45) % 8
    ];
}


// =====================================================
// LOCAL TIME
// =====================================================

function formatLocalTime(timestamp, timezoneOffset) {

    const date = new Date(
        (timestamp + timezoneOffset) * 1000
    );

    return date.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC"
    });
}


// =====================================================
// DATE
// =====================================================

function updateDate(timezoneOffset = 0) {

    const date = new Date(
        Date.now() + timezoneOffset * 1000
    );

    setText(
        "currentDate",
        date.toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC"
        })
    );
}


// =====================================================
// WEATHER BACKGROUND
// =====================================================

function updateWeatherBackground(condition, iconCode) {

    const hero = document.getElementById("heroWeather");

    if (!hero) return;

    hero.classList.remove(
        "sunny",
        "cloudy",
        "rainy",
        "night"
    );

    if (iconCode.endsWith("n")) {

        hero.classList.add("night");
        return;
    }

    if (condition === "Clear") {

        hero.classList.add("sunny");

    } else if (
        condition === "Rain" ||
        condition === "Drizzle" ||
        condition === "Thunderstorm"
    ) {

        hero.classList.add("rainy");

    } else {

        hero.classList.add("cloudy");
    }
}


// =====================================================
// HOURLY FORECAST
// =====================================================

function renderHourlyForecast() {

    const container =
        document.getElementById("hourlyForecast");

    if (!container) return;

    container.innerHTML = "";

    if (!forecastData || !forecastData.list) {

        container.textContent = "Hourly forecast unavailable.";
        return;
    }

    const hours = forecastData.list.slice(0, 8);

    hours.forEach((item, index) => {

        const time = new Date(item.dt * 1000);

        const label = index === 0
            ? "Now"
            : time.toLocaleTimeString("en-IN", {
                hour: "numeric",
                hour12: true
            });

        const temp = convertTemperature(item.main.temp);
        const icon = item.weather[0].icon;
        const description = item.weather[0].description;
        const rainChance = Math.round(item.pop * 100);

        const card = document.createElement("div");

        card.className = "hour-card";

        card.innerHTML = `
            <p class="hour-time">${label}</p>

            <img
                src="https://openweathermap.org/img/wn/${icon}@2x.png"
                alt="${description}"
            >

            <h3>${temp}°${currentUnit}</h3>

            <p class="rain-label">${rainChance}% rain</p>
        `;

        container.appendChild(card);
    });
}


// =====================================================
// FIVE DAY FORECAST
// =====================================================

function renderDailyForecast() {

    const container =
        document.getElementById("dailyForecast");

    if (!container) return;

    container.innerHTML = "";

    if (!forecastData || !forecastData.list) {

        container.textContent = "Daily forecast unavailable.";
        return;
    }

    const groups = {};

    forecastData.list.forEach(item => {

        const date = new Date(item.dt * 1000);

        const key = date.toLocaleDateString("en-CA", {
            timeZone: "UTC"
        });

        if (!groups[key]) {
            groups[key] = [];
        }

        groups[key].push(item);
    });

    const days = Object.entries(groups).slice(0, 5);

    days.forEach(([key, entries], index) => {

        const temperatures = entries.map(
            item => item.main.temp
        );

        const minTemp = convertTemperature(
            Math.min(...temperatures)
        );

        const maxTemp = convertTemperature(
            Math.max(...temperatures)
        );

        const midday = entries.reduce((best, item) => {

            const hour = new Date(item.dt * 1000).getUTCHours();

            const bestHour =
                new Date(best.dt * 1000).getUTCHours();

            return Math.abs(hour - 12) <
                Math.abs(bestHour - 12)
                ? item
                : best;

        }, entries[0]);

        const date = new Date(key + "T12:00:00Z");

        const dayName = index === 0
            ? "Today"
            : date.toLocaleDateString("en-IN", {
                weekday: "long",
                timeZone: "UTC"
            });

        const dateLabel = date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            timeZone: "UTC"
        });

        const icon = midday.weather[0].icon;
        const description = midday.weather[0].description;

        const rainChance = Math.round(
            Math.max(...entries.map(item => item.pop || 0)) * 100
        );

        const row = document.createElement("div");

        row.className = "day-row";

        row.innerHTML = `
            <div>
                <p class="day-name">${dayName}</p>
                <span class="day-date">${dateLabel}</span>
            </div>

            <div class="day-weather">
                <img
                    src="https://openweathermap.org/img/wn/${icon}@2x.png"
                    alt="${description}"
                >
                <span>${capitalize(description)}</span>
            </div>

            <div class="day-temp">
                <strong>${maxTemp}°${currentUnit}</strong>
                <span>${minTemp}°${currentUnit}</span>
            </div>

            <div class="day-rain">${rainChance}% rain</div>
        `;

        container.appendChild(row);
    });
}


// =====================================================
// WEATHER SUMMARY
// =====================================================

function renderWeatherSummary() {

    if (!currentWeather) return;

    const data = currentWeather;

    const condition = data.weather[0].description;
    const mainCondition = data.weather[0].main;

    const temp = convertTemperature(data.main.temp);
    const humidity = data.main.humidity;
    const wind = data.wind.speed;

    let advice = "";

    if (mainCondition === "Rain") {

        advice =
            "Rain is currently reported. Consider carrying an umbrella.";

    } else if (mainCondition === "Thunderstorm") {

        advice =
            "Thunderstorm conditions are reported. Take precautions outdoors.";

    } else if (data.main.temp >= 35) {

        advice =
            "Conditions are hot. Stay hydrated and avoid prolonged sun exposure.";

    } else if (data.main.temp <= 10) {

        advice =
            "Conditions are cold. Consider wearing warm clothing.";

    } else if (humidity >= 80) {

        advice =
            "Humidity is high. The air may feel more humid.";

    } else if (wind >= 10) {

        advice =
            "Wind speeds are elevated. Be mindful of windy conditions.";

    } else {

        advice =
            "Weather conditions are currently " +
            condition +
            ". Check the forecast to plan your day.";
    }

    setText(
        "summaryTitle",
        `Weather in ${data.name}`
    );

    setText(
        "weatherSummary",
        `Currently ${temp}°${currentUnit} with ${condition}. ` +
        `Humidity is ${humidity}% and wind speed is ${wind.toFixed(1)} m/s. ` +
        advice
    );
}


// =====================================================
// SEARCH BUTTON AND ENTER KEY
// =====================================================

function setupSearch() {

    const searchBtn = document.getElementById("searchBtn");
    const cityInput = document.getElementById("cityInput");

    if (searchBtn) {

        searchBtn.addEventListener("click", () => {

            getWeatherByCity(cityInput ? cityInput.value : "");

        });
    }

    if (cityInput) {

        cityInput.addEventListener("keydown", event => {

            if (event.key === "Enter") {
                getWeatherByCity(cityInput.value);
            }

        });
    }
}


// =====================================================
// QUICK CITY BUTTONS
// =====================================================

function setupQuickCities() {

    document.querySelectorAll(".city-link").forEach(button => {

        button.addEventListener("click", () => {

            const city = button.dataset.city;

            if (city) {
                getWeatherByCity(city);
            }
        });
    });
}


// =====================================================
// REFRESH WEATHER
// =====================================================

function setupRefresh() {

    const refreshBtn =
        document.getElementById("refreshBtn");

    if (refreshBtn) {

        refreshBtn.addEventListener("click", () => {

            getWeatherByCity(currentCity);

        });
    }
}


// =====================================================
// MY LOCATION
// =====================================================

function setupLocation() {

    const locationBtn =
        document.getElementById("locationBtn");

    if (!locationBtn) return;

    locationBtn.addEventListener("click", () => {

        if (!navigator.geolocation) {

            showMessage("Location services are not supported.");
            return;
        }

        const requestId = ++activeRequest;

        showLoading(true);
        clearMessage();

        navigator.geolocation.getCurrentPosition(

            async position => {

                if (requestId !== activeRequest) return;

                try {

                    const latitude = position.coords.latitude;
                    const longitude = position.coords.longitude;

                    const result = await fetchWeather(
                        latitude,
                        longitude,
                        null
                    );

                    if (requestId !== activeRequest) return;

                    currentWeather = result.weather;
                    forecastData = result.forecast;
                    currentCity = result.weather.name;

                    renderWeather();
                    renderHourlyForecast();
                    renderDailyForecast();
                    renderWeatherSummary();

                    const cityInput =
                        document.getElementById("cityInput");

                    if (cityInput) {
                        cityInput.value = currentCity;
                    }

                    updateServiceStatus("Connected");

                    showMessage(
                        result.forecastError
                            ? "Current weather loaded. Forecast unavailable."
                            : "Your local weather has been loaded.",
                        !result.forecastError
                    );

                } catch (error) {

                    if (requestId === activeRequest) {
                        showMessage(error.message);
                    }

                } finally {

                    if (requestId === activeRequest) {
                        showLoading(false);
                    }
                }
            },

            error => {

                if (requestId !== activeRequest) return;

                showLoading(false);

                if (error.code === 1) {

                    showMessage(
                        "Location access denied. Allow location permission."
                    );

                } else if (error.code === 2) {

                    showMessage("Your location is unavailable.");

                } else if (error.code === 3) {

                    showMessage("Location request timed out.");

                } else {

                    showMessage("Unable to detect your location.");
                }
            },

            {
                enableHighAccuracy: false,
                timeout: 10000
            }
        );
    });
}


// =====================================================
// API ERROR HELPERS
// =====================================================

function getAPIError(status) {

    if (status === 401) {
        return "Invalid API key or API subscription access problem.";
    }

    if (status === 404) {
        return "City not found.";
    }

    if (status === 429) {
        return "API request limit reached.";
    }

    if (status >= 500) {
        return "Weather service is temporarily unavailable.";
    }

    return `Weather API error: ${status}`;
}


// =====================================================
// MESSAGE DISPLAY
// =====================================================

function showMessage(text, success = false) {

    const message = document.getElementById("message");

    if (!message) return;

    message.textContent = text;

    message.classList.toggle("success", success);
}


function clearMessage() {

    const message = document.getElementById("message");

    if (!message) return;

    message.textContent = "";

    message.classList.remove("success");
}


// =====================================================
// LOADING DISPLAY
// =====================================================

function showLoading(isLoading) {

    const loading = document.getElementById("loading");

    const dashboard =
        document.getElementById("weatherDashboard");

    const searchBtn =
        document.getElementById("searchBtn");

    if (loading) {
        loading.classList.toggle("hidden", !isLoading);
    }

    if (dashboard) {
        dashboard.classList.toggle("hidden", isLoading);
    }

    if (searchBtn) {

        searchBtn.disabled = isLoading;

        searchBtn.textContent = isLoading
            ? "Loading..."
            : "Explore Weather";
    }
}


// =====================================================
// SERVICE STATUS
// =====================================================

function updateServiceStatus(status) {

    setText("serviceStatus", status);
}


// =====================================================
// SAFE TEXT UPDATE
// =====================================================

function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}


// =====================================================
// CAPITALIZE TEXT
// =====================================================

function capitalize(text) {

    if (!text) return "";

    return text.charAt(0).toUpperCase() + text.slice(1);
}


// =====================================================
// SIDEBAR NAVIGATION
// =====================================================

function setupNavigation() {

    const navItems =
        document.querySelectorAll(".nav-item");

    navItems.forEach(item => {

        item.addEventListener("click", () => {

            navItems.forEach(nav => {
                nav.classList.remove("active");
            });

            item.classList.add("active");
        });
    });
}


// =====================================================
// BACK TO TOP
// =====================================================

function setupBackToTop() {

    const backTopBtn =
        document.getElementById("backTopBtn");

    if (!backTopBtn) return;

    backTopBtn.addEventListener("click", () => {

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    });
}


// =====================================================
// API CONNECTION TEST
// =====================================================

async function testWeatherAPI() {

    console.log("Testing OpenWeatherMap API...");

    try {

        const url =
            `${BASE_URL}/weather?q=Chennai&appid=${API_KEY}&units=metric`;

        const data = await fetchWeatherAPI(url);

        console.log("API CONNECTION SUCCESSFUL");
        console.log("City:", data.name);
        console.log("Temperature:", data.main.temp);
        console.log("Weather:", data.weather[0].description);

        return true;

    } catch (error) {

        console.error("API CONNECTION FAILED:", error.message);

        return false;
    }
}
if (window.lucide) {
    window.lucide.createIcons();
}