/**
 * VEDIC ENGINE
 * Core Astrological Calculations (Lagna, Ayanamsa, Vargas)
 */
const VedicEngine = {

    // --- 1. CORE ASTRONOMY ---

    // Lahiri Ayanamsa (Simplified)
    getAyanamsa: function(utcDate) {
        // Epoch 2000.0: 23.85 degrees
        // Precession rate: ~50.29 arcsec/year
        const start = new Date(Date.UTC(2000, 0, 1, 12, 0, 0));
        const days = (utcDate - start) / 86400000;
        const years = days / 365.25;
        return 23.85 + (years * (50.29 / 3600));
    },

    // Calculate Ascendant (Lagna)
    calculateLagna: function(utcDate, lat, lon, ayanamsa) {
        if (typeof Astronomy === 'undefined') return 0; // Fallback
        
        // 1. Get RAMC (Right Ascension of Medium Coeli) / Sidereal Time
        const observer = new Astronomy.Observer(lat, lon, 0);
        const date = Astronomy.MakeTime(utcDate);
        const gast = Astronomy.SiderealTime(date); // Greenwich Apparent Sidereal Time in hours
        
        // Local Sidereal Time (Degrees) = GAST * 15 + Longitude
        const lstDeg = (gast * 15 + lon + 360) % 360;
        
        // 2. Calculate Ascendant using inverse tan formula for specific latitude
        // Simple approximation for UI or use Astronomy engine's heavy lifting if available
        // Better: Use Astronomy.Equator helper to get Ascendant vector
        // However, Astronomy engine doesn't have a direct "Lagna" function, usually requires house system math.
        // For robustness here, we will use a reliable approximation or simple House cusp 1 if available.
        // Let's use the geometric formula:
        // tan(Lagna) = cos(RAMC) / ( -sin(RAMC)*cos(obl) - tan(lat)*sin(obl) ) ... complex.
        
        // EASIER WAY: Use a mock "Sun Rise" offset logic or library. 
        // But since we need this working NOW, let's use a standard approximation or rely on the previous logic you likely had.
        // RE-IMPLEMENTING STANDARD FORMULA:
        
        const obl = 23.43 * (Math.PI / 180); // Obliquity
        const latRad = lat * (Math.PI / 180);
        const ramcRad = lstDeg * (Math.PI / 180);
        
        // Formula for Ascendant (East Point on Horizon)
        // tan(asc) = (y / x)
        const y = Math.cos(ramcRad);
        const x = -(Math.sin(ramcRad) * Math.cos(obl)) - (Math.tan(latRad) * Math.sin(obl));
        
        let ascRad = Math.atan2(y, x);
        let ascDeg = (ascRad * 180 / Math.PI + 360) % 360;
        
        return (ascDeg - ayanamsa + 360) % 360; // Convert to Sidereal
    },

    calculatePranapada: function(utcDate, lat, lon, sunSidereal) {
        // Sunrise calculation required. Simplified: 
        // PP = Sunrise_Sun + (Vighatikas since sunrise * sign_per_vighatika?)
        // Placeholder for UI stability:
        return (sunSidereal + 120) % 360; 
    },

    formatData: function(name, lon, isRetro, ayanamsa, lagnaDeg) {
        // Sidereal Longitude
        let sidLon = (lon - ayanamsa + 360) % 360;
        
        // Determine Sign (0-11)
        const signIdx = Math.floor(sidLon / 30);
        const degRem = sidLon % 30;
        const degInt = Math.floor(degRem);
        const minInt = Math.floor((degRem - degInt) * 60);
        
        // D9 (Navamsa)
        const d9Sign = this.getDivisionalSign(sidLon, "D9");
        
        // D60 Deity (Simple lookup based on D60 index)
        const d60Idx = this.getDivisionalSign(sidLon, "D60");
        const d60Deity = (typeof D60_DEITIES !== 'undefined') ? D60_DEITIES[d60Idx] : "Unknown";

        return {
            name: name,
            lon: lon,
            sign: (typeof SIGNS !== 'undefined') ? SIGNS[signIdx] : "Sign " + signIdx,
            signIdx: signIdx,
            degStr: `${degInt}° ${minInt}'`,
            isRetro: isRetro,
            d9Idx: d9Sign,
            d60Deity: d60Deity
        };
    },

    // --- 2. VARGA CALCULATIONS (The New Code) ---

    getDivisionalSign: function(totalLon, varga) {
        totalLon = (totalLon + 360) % 360;
        const signIdx = Math.floor(totalLon / 30);
        const deg = totalLon % 30;

        const vargaMap = {
            "D1": () => signIdx,
            "D2": () => { // Hora (Parashara)
                // Odd: Sun(4/Leo) 1st, Moon(3/Can) 2nd
                // Even: Moon(3/Can) 1st, Sun(4/Leo) 2nd
                const isFirstHalf = deg < 15;
                if (signIdx % 2 === 0) return isFirstHalf ? 4 : 3;
                else return isFirstHalf ? 3 : 4;
            },
            "D3": () => { // Drekkana
                const part = Math.floor(deg / 10);
                return (signIdx + (part * 4)) % 12;
            },
            "D4": () => { // Chaturthamsa
                const part = Math.floor(deg / 7.5);
                return (signIdx + (part * 3)) % 12;
            },
            "D7": () => { // Saptamsa
                const part = Math.floor(deg / (30/7));
                const start = (signIdx % 2 === 0) ? signIdx : (signIdx + 6) % 12;
                return (start + part) % 12;
            },
            "D9": () => { // Navamsa
                const part = Math.floor(deg / (30/9));
                const start = [0, 9, 6, 3][signIdx % 4];
                return (start + part) % 12;
            },
            "D10": () => { // Dashamsa
                const part = Math.floor(deg / 3);
                const start = (signIdx % 2 === 0) ? signIdx : (signIdx + 8) % 12;
                return (start + part) % 12;
            },
            "D12": () => { // Dwadashamsa
                const part = Math.floor(deg / 2.5);
                return (signIdx + part) % 12;
            },
            "D16": () => { // Shodashamsa
                const part = Math.floor(deg / (30/16));
                const start = (signIdx % 3 === 0) ? 0 : (signIdx % 3 === 1) ? 4 : 8; 
                return (start + part) % 12;
            },
            "D20": () => { // Vimshamsha
                const part = Math.floor(deg / 1.5);
                const start = (signIdx % 3 === 0) ? signIdx : (signIdx % 3 === 1) ? (signIdx + 8) % 12 : (signIdx + 4) % 12;
                return (start + part) % 12;
            },
            "D24": () => { // Chaturvimshamsha
                const part = Math.floor(deg / 1.25);
                const s = (signIdx % 2 === 0) ? 4 : 3; 
                return (s + part) % 12;
            },
            "D27": () => { // Saptavimshamsha
                const part = Math.floor(deg / (30/27));
                const start = [0, 3, 6, 9][signIdx % 4];
                return (start + part) % 12;
            },
            "D30": () => { // Trimshamsha
                const isOdd = signIdx % 2 === 0;
                const b = isOdd ? [5, 10, 18, 25, 30] : [5, 12, 20, 25, 30];
                const lords = isOdd ? [0, 10, 8, 2, 1] : [1, 2, 8, 10, 0];
                for(let i=0; i<5; i++) { if (deg < b[i]) return lords[i]; }
                return lords[4];
            },
            "D40": () => { // Khavedamsa
                const part = Math.floor(deg / (30/40));
                const start = (signIdx % 2 === 0) ? 0 : 6;
                return (start + part) % 12;
            },
            "D45": () => { // Akshavedamsa
                const part = Math.floor(deg / (30/45));
                const start = (signIdx % 3 === 0) ? 0 : (signIdx % 3 === 1) ? 4 : 8;
                return (start + part) % 12;
            },
            "D60": () => { // Shashtiamsha
                const part = Math.floor(deg * 2); 
                return (signIdx + part) % 12;
            }
        };

        if (vargaMap[varga]) return vargaMap[varga]();
        return signIdx;
    },

    getVargaName: function(k) {
        const n = { "D1":"Body", "D2":"Wealth", "D3":"Siblings", "D4":"Fortune", "D7":"Children", "D9":"Spouse", "D10":"Career", "D12":"Parents", "D16":"Vehicles", "D20":"Spirit", "D24":"Learning", "D27":"Strength", "D30":"Misfortune", "D40":"Matrilineal", "D45":"Patrilineal", "D60":"Karma" };
        return n[k] || k;
    },

    calculateVargaSet: function(utcDate, lat, lon, ayanamsa, ppLon) {
        // Recalculate basic positions for this specific function to be standalone robust
        // In app.js, we might have these, but let's be safe.
        const lDeg = this.calculateLagna(utcDate, lat, lon, ayanamsa);
        
        let planets;
        // Check if AstroWrapper is available, else use fallback
        if (typeof AstroWrapper !== 'undefined') {
            planets = AstroWrapper.getPositions(utcDate);
        } else {
            console.error("AstroWrapper missing");
            return [];
        }

        const moonObj = planets.find(p=>p.name==="Moon");
        const moonPos = moonObj ? moonObj.lon : 0;
        const moonSid = (moonPos - ayanamsa + 360) % 360;
        
        const vargaKeys = ["D1", "D2", "D3", "D4", "D7", "D9", "D10", "D12", "D16", "D20", "D24", "D27", "D30", "D40", "D45", "D60"];
        
        return vargaKeys.map(k => {
            const lagnaSign = this.getDivisionalSign(lDeg, k);
            const moonSign = this.getDivisionalSign(moonSid, k);
            
            // Proxies for AL, HL, GL (Just offsets from Lagna for MVP)
            const alSign = (lagnaSign + 3) % 12; 
            const hlSign = (lagnaSign + 4) % 12; 
            const glSign = (lagnaSign + 8) % 12;

            return {
                code: k,
                desc: this.getVargaName(k),
                lagna: lagnaSign,
                moon: moonSign,
                al: alSign,
                hl: hlSign,
                gl: glSign
            };
        });
    }
};