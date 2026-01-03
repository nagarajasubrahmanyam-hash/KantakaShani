/**
 * TRANSIT ENGINE
 * Handles Kaṇṭaka Śani, Gocara Varga Logic, and Remedies
 */
const TransitEngine = {
    
    // --- 1. KAṆṬAKA DETECTION ---
    // Rule: Transiting Saturn (Navamsa Sign) aspects 10th from Reference
    checkKantaka: function(saturnNavamsaSign, referenceSign) {
        // 1. Find the 10th House from the Reference (Moon/AL/etc)
        // If Moon is Aries(0), 10th is Capricorn(9).
        // Formula: (Ref + 9) % 12
        let targetHouse = (referenceSign + 9) % 12;

        // 2. Does Saturn Aspect this Target?
        // Saturn Aspects: 1 (Conjunct), 3, 7, 10
        // We check if 'targetHouse' is at index 0, 2, 6, 9 from Saturn
        
        let dist = (targetHouse - saturnNavamsaSign + 12) % 12;
        
        // Distances:
        // 0 = Conjunction (1st)
        // 2 = 3rd Aspect (e.g., Sat in Aries aspects Gemini)
        // 6 = 7th Aspect
        // 9 = 10th Aspect
        
        const isHit = [0, 2, 6, 9].includes(dist);
        return isHit;
    },

    // --- 2. REMEDY SELECTOR ---
    // Rule: Odd/Vimśapāda -> Chandi, Even/Samapāda -> Vinayaka
    getRemedy: function(vargaLagnaSign) {
        // Vimśapāda (Forward/Odd-Footed): Aries(0), Taurus(1), Gemini(2), Libra(6), Scorpio(7), Sag(8)
        // Samapāda (Reverse/Even-Footed): Cancer(3), Leo(4), Virgo(5), Cap(9), Aqu(10), Pis(11)
        
        const vimsas = [0, 1, 2, 6, 7, 8];
        const isVimsa = vimsas.includes(vargaLagnaSign);

        if (isVimsa) {
            return {
                deity: "CHANDI",
                icon: "🔥",
                desc: "Vimśapāda (Odd/Forward)",
                mantra: "Oṃ Hrīṃ Hrīṃ Hrīṃ Chāmuṇḍāye Vitche"
            };
        } else {
            return {
                deity: "VINAYAKA",
                icon: "🐘",
                desc: "Samapāda (Even/Reverse)",
                mantra: "Oṃ Hrīṃ Gaṃ Hrīṃ Mahā Gaṇapataye Namaḥ Svāhā"
            };
        }
    },

    // --- 3. TIMELINE GENERATOR ---
    // Scans future 365 days to find Saturn Navamsa Ingresses
    generateTimeline: function(startUtcDate) {
        const segments = [];
        let cursor = new Date(startUtcDate);
        let currentNav = this.getSaturnNavamsa(cursor);
        
        // Push initial state
        segments.push({ 
            date: cursor.toISOString().split('T')[0], 
            navamsa: currentNav.sign,
            rasi: currentNav.rasi
        });

        // Scan forward 1 year (approx 3 day steps for speed, then refine)
        for (let i = 0; i < 365; i+=3) {
            cursor.setDate(cursor.getDate() + 3);
            let nextNav = this.getSaturnNavamsa(cursor);
            
            if (nextNav.sign !== segments[segments.length-1].navamsa) {
                // Change detected! Refine to exact day
                // (Optional: Binary search for hour precision, but Day is fine for UI)
                segments.push({
                    date: cursor.toISOString().split('T')[0],
                    navamsa: nextNav.sign,
                    rasi: nextNav.rasi
                });
            }
        }
        return segments;
    },

    // Helper: Get Saturn's Position for a Date
    getSaturnNavamsa: function(date) {
        // Use AstroWrapper (assumes it handles arbitrary dates)
        // Note: AstroWrapper in your file assumes 'getPositions' does the calculation
        const pos = AstroWrapper.getPositions(date);
        const sat = pos.find(p => p.name === "Saturn");
        const ayan = VedicEngine.getAyanamsa(date);
        const satSid = (sat.lon - ayan + 360) % 360;
        
        const rasi = Math.floor(satSid / 30);
        const nav = VedicEngine.getDivisionalSign(satSid, "D9");
        
        return { rasi: rasi, sign: nav };
    }

    
};