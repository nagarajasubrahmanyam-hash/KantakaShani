/**
 * GEO-TIME LIBRARY (Fixed)
 */
const GeoTime = {
    
    /**
     * MISSING FUNCTION: searchCity
     * Searches for city coordinates using OpenStreetMap Nominatim
     */
    searchCity: async function(query) {
        try {
            // Nominatim requires a User-Agent or it may block the request
            const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5`;
            const res = await fetch(url, {
                headers: { 'Accept-Language': 'en' }
            });
            const data = await res.json();
            
            // Map the API response to the format app.js expects
            return data.map(item => ({
                name: item.display_name,
                display_name: item.display_name,
                lat: parseFloat(item.lat),
                lon: parseFloat(item.lon)
            }));
        } catch (e) {
            console.error("GeoTime: Search Error", e);
            return [];
        }
    },

    fetchZoneName: async function(lat, lon) {
        try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&timezone=auto`;
            const res = await fetch(url);
            const data = await res.json();
            return data.timezone || null;
        } catch (e) {
            console.error("GeoTime: Timezone API Error", e);
            return null;
        }
    },

    calculateOffset: function(dateStr, timeStr, zoneName) {
        if (!window.luxon) {
            console.warn("GeoTime: Luxon missing, using default +5.5");
            return 5.5;
        }
        try {
            const dt = luxon.DateTime.fromISO(`${dateStr}T${timeStr}`, { zone: zoneName });
            return dt.offset / 60;
        } catch (e) {
            return 5.5;
        }
    }
};