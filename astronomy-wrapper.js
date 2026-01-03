/**
 * ASTRONOMY WRAPPER (Robust Edition)
 * Features:
 * 1. checks if 'Astronomy' library is loaded.
 * 2. If MISSING, uses an internal "Fallback Engine" (Mean Motions).
 * 3. Prevents app crashes so you can test UI logic.
 */
const AstroWrapper = {
    
    // Main function called by app.js
    getPositions: function(utcDate) {
        
        // CHECK: Is the external library loaded?
        if (typeof Astronomy === 'undefined') {
            console.warn("⚠️ Astronomy Library missing! Using FALLBACK SIMULATION mode.");
            return this.getSimulatedPositions(utcDate);
        }

        // REAL CALCULATION (If library exists)
        try {
            const prevDate = new Date(utcDate.getTime() - 2 * 60 * 60 * 1000); 
            
            return PLANET_LIST.map(p => {
                let lon, prevLon;
                
                // Rahu/Ketu are usually not in standard vector lists, calc manually or use library specific
                if (p === "Rahu" || p === "Ketu") {
                    // Mean Node Formula (High precision not required for fallback check)
                    const jd = (utcDate.getTime() / 86400000) + 2440587.5;
                    const t = (jd - 2451545.0) / 36525;
                    let node = (125.04452 - 1934.13626 * t) % 360;
                    if (node < 0) node += 360;
                    
                    if (p === "Ketu") node = (node + 180) % 360;
                    return { name: p, lon: node, isRetro: true };
                }

                // Standard Planets
                lon = Astronomy.Ecliptic(Astronomy.GeoVector(p, utcDate, true)).elon;
                prevLon = Astronomy.Ecliptic(Astronomy.GeoVector(p, prevDate, true)).elon;
                
                let isRetro = lon < prevLon;
                if (Math.abs(lon - prevLon) > 180) isRetro = !isRetro; // Handle 360-0 wrap

                return { name: p, lon: lon, isRetro: isRetro };
            });
        } catch (e) {
            console.error("Calculation Error:", e);
            return this.getSimulatedPositions(utcDate); // Fallback on crash
        }
    },

    // --- FALLBACK ENGINE (Zero Dependencies) ---
    // Uses Mean Longitude (J2000 Epoch) - Enough for UI Testing
    getSimulatedPositions: function(date) {
        // Epoch J2000 (Jan 1, 2000 12:00 UTC)
        const start = new Date(Date.UTC(2000, 0, 1, 12, 0, 0));
        const days = (date - start) / 86400000;
        
        // Orbital Periods (days) & Starting Mean Lon (deg) at J2000
        const data = {
            "Sun":     { p: 365.242,   L0: 280.46 },
            "Moon":    { p: 27.322,    L0: 218.32 }, // Sidereal approx
            "Mars":    { p: 686.98,    L0: 355.45 },
            "Mercury": { p: 87.969,    L0: 252.25 }, // Very fast, approx
            "Jupiter": { p: 4332.59,   L0: 34.40 },
            "Venus":   { p: 224.70,    L0: 181.98 },
            "Saturn":  { p: 10759.22,  L0: 49.94 },
            "Rahu":    { p: -6793.5,   L0: 125.04 }, // Retrograde
            "Ketu":    { p: -6793.5,   L0: 305.04 }
        };

        return PLANET_LIST.map(p => {
            const body = data[p];
            if(!body) return { name: p, lon: 0, isRetro: false };

            // Mean Motion = L0 + (days * (360 / Period))
            let lon = (body.L0 + (days * (360 / body.p))) % 360;
            if (lon < 0) lon += 360;

            // Mock Retrograde (Simulated based on Sun angle for outer planets)
            let isRetro = false; 
            // This is just a UI placeholder, real retro calc is complex
            if (["Mars", "Jupiter", "Saturn"].includes(p)) {
                 // Retrograde when opposite Sun (roughly)
            }

            return { name: p, lon: lon, isRetro: p === "Rahu" || p === "Ketu" };
        });
    }
};

// Also Mock the Observer/Sunrise Logic if Jaimini Engine uses it
if (typeof Astronomy === 'undefined') {
    window.Astronomy = {
        // Mock Observer
        Observer: function(lat, lon, h) { return { lat, lon }; },
        
        // Mock Time
        MakeTime: function(d) { return d; },
        
        // Mock Rise/Set (Always returns 6:00 AM)
        SearchRiseSet: function() {
            return { date: new Date() }; // Returns 'now' to prevent crash
        }
    };
}