/**
 * APP ORCHESTRATOR - FIXED FINAL VERSION
 * Fixes: City Search ID mismatch & Transit Tab container IDs
 */
const app = {
    // Global State
    tpDate: null,
    searchTimer: null, // For debouncing search

    // --- 1. INITIALIZATION ---
    init: function() {
        // Theme Setup
        const storedTheme = localStorage.getItem('vedic_theme') || 'dark';
        document.documentElement.setAttribute('data-theme', storedTheme);

        const now = new Date();
        const pfx = 'm';
        
        // Initialize Inputs
        if (document.getElementById(`${pfx}_dob`)) {
            document.getElementById(`${pfx}_dob`).value = now.toISOString().split('T')[0];
            // Format time as HH:MM:SS
            document.getElementById(`${pfx}_tob`).value = now.toTimeString().slice(0, 8);
            
            const tpInput = document.getElementById('m_tp_year');
            if (tpInput) tpInput.value = now.getFullYear();
        }

        // Set Default Location
        this.setManualLocation(pfx, "New Delhi, India", 28.6139, 77.2090, 5.5);

        // --- FIX: CITY SEARCH LISTENER ---
        // Changed target ID from 'm_city_search' to 'm_city' to match index.html
        const searchInput = document.getElementById(`${pfx}_city`);
        const resultsBox = document.getElementById(`${pfx}_city_results`);

        if (searchInput && resultsBox) {
            searchInput.addEventListener('input', (e) => {
                const query = e.target.value;
                
                // Clear previous timer (Debounce)
                clearTimeout(this.searchTimer);
                
                if (query.length < 3) {
                    resultsBox.style.display = 'none';
                    return;
                }

                // Set new timer to search after 500ms
                this.searchTimer = setTimeout(async () => {
                    // Check if GeoTime is loaded
                    if (typeof GeoTime === 'undefined') {
                        console.error("GeoTime library not loaded.");
                        return;
                    }

                    const cities = await GeoTime.searchCity(query);
                    resultsBox.innerHTML = '';
                    
                    if (cities.length === 0) {
                        resultsBox.style.display = 'none';
                        return;
                    }

                    cities.forEach(city => {
                        const div = document.createElement('div');
                        // Use 'search-item' class to match style.css
                        div.className = 'search-item'; 
                        div.innerText = city.display_name;
                        div.onclick = () => {
                            // On select: Update inputs and fetch timezone
                            this.setManualLocation(pfx, city.display_name, city.lat, city.lon, 5.5);
                            
                            // Auto-fetch TZ
                            GeoTime.fetchZoneName(city.lat, city.lon).then(tzName => {
                                console.log("Timezone found:", tzName);
                                // Optional: You could update the TZ input here if GeoTime returns an offset
                                // const offset = GeoTime.calculateOffset(..., tzName);
                                // document.getElementById(`${pfx}_tz`).value = offset;
                            });

                            resultsBox.style.display = 'none';
                        };
                        resultsBox.appendChild(div);
                    });
                    resultsBox.style.display = 'block';
                }, 500);
            });
        }

        // Close search on click outside
        document.addEventListener('click', (e) => {
            if (resultsBox && !e.target.closest('.input-group')) {
                resultsBox.style.display = 'none';
            }
        });
    },

    // --- 2. MAIN CALCULATION ---
    calculate: function(pfx) {
        try {
            // Inputs
            const dateStr = document.getElementById(`${pfx}_dob`).value;
            const timeStr = document.getElementById(`${pfx}_tob`).value;
            const latInput = document.getElementById(`${pfx}_lat`);
            const lonInput = document.getElementById(`${pfx}_lon`);
            
            // Fallback values if dataset is empty
            const lat = parseFloat(latInput.dataset.val || latInput.value || 28.6139);
            const lon = parseFloat(lonInput.dataset.val || lonInput.value || 77.2090);
            const tz = parseFloat(document.getElementById(`${pfx}_tz`).value || 5.5);
            
            // Parse Date
            const [y, m, d] = dateStr.split('-').map(Number);
            const [h, min] = timeStr.split(':').map(Number);
            
            // Construct UTC
            const localMs = Date.UTC(y, m-1, d, h, min, 0);
            const utcMs = localMs - (tz * 3600000);
            const birthUtc = new Date(utcMs);

            // Vedic Calc
            const ayan = VedicEngine.getAyanamsa(birthUtc);
            const pPositions = AstroWrapper.getPositions(birthUtc);
            
            // Render Table
            const tbody = document.getElementById(`${pfx}_table_body`);
            if (tbody) {
                tbody.innerHTML = '';
                const lagna = VedicEngine.calculateLagna(birthUtc, lat, lon, ayan);
                const lagnaSign = Math.floor(lagna / 30);
                
                // Add Lagna Row
                // Note: index.html table has 4 cols: Planet, Position, D9, D60
                const lagnaD9 = VedicEngine.getDivisionalSign(lagna, "D9");
                const lagnaD60 = VedicEngine.getDivisionalSign(lagna, "D60");
                const lagnaD60Deity = (typeof D60_DEITIES !== 'undefined') ? D60_DEITIES[lagnaD60] : "-";

                tbody.innerHTML += `
                    <tr class="highlight-row" style="background: rgba(255,255,255,0.05)">
                        <td><strong>Ascendant</strong></td>
                        <td>${SIGNS[lagnaSign]} ${(lagna % 30).toFixed(2)}°</td>
                        <td>${SIGNS[lagnaD9]}</td>
                        <td>${lagnaD60Deity}</td>
                    </tr>
                `;

                pPositions.forEach(p => {
                    const sidereal = (p.lon - ayan + 360) % 360;
                    const signIdx = Math.floor(sidereal / 30);
                    const deg = sidereal % 30;
                    
                    const d9Sign = VedicEngine.getDivisionalSign(sidereal, "D9");
                    
                    const d60Lord = VedicEngine.getDivisionalSign(sidereal, "D60");
                    const d60Deity = (typeof D60_DEITIES !== 'undefined') ? D60_DEITIES[d60Lord] : "-";

                    tbody.innerHTML += `
                        <tr>
                            <td>${p.name} ${p.isRetro ? '(R)' : ''}</td>
                            <td>${SIGNS[signIdx]} ${deg.toFixed(2)}°</td>
                            <td>${SIGNS[d9Sign]}</td>
                            <td>${d60Deity}</td>
                        </tr>
                    `;
                });
            }

            // Tithi Pravesha Logic
            const targetYearInput = document.getElementById('m_tp_year');
            const targetYear = targetYearInput ? parseInt(targetYearInput.value) : new Date().getFullYear();

            if (typeof TPEngine !== 'undefined' && typeof TPEngine.calculateTP === 'function' && pPositions.length > 0) {
                const sun = pPositions.find(p => p.name === "Sun").lon;
                const moon = pPositions.find(p => p.name === "Moon").lon;
                
                // Note: TPEngine expects month as 1-based
                const tp = TPEngine.calculateTP({ sunLon: sun, moonLon: moon, month: m, day: d }, targetYear);
                
                // Update State
                app.tpDate = tp.start;
                app.transit.timelineData = []; // Force refresh of transit timeline

                const tpEl = document.getElementById('tp-details');
                if (tpEl) {
                    tpEl.innerHTML = `
                        <div class="status-row"><span>Target Year:</span><strong>${targetYear}</strong></div>
                        <div class="status-row"><span>Return Date:</span><strong>${tp.start.toLocaleDateString()}</strong></div>
                        <div class="status-row"><span>Return Time:</span><strong>${tp.start.toLocaleTimeString()}</strong></div>
                    `;
                }
            }

            // Refresh Transit if Visible
            if (document.getElementById('tab_transit')?.style.display !== 'none') {
                this.transit.init(pfx);
            }
        } catch (e) {
            console.error("Calculation Error:", e);
            alert("Calculation failed. Check console for details.");
        }
    },

    // --- 3. UI HANDLERS ---
    ui: {
        switchTab: function(tabName) {
            // Hide all content
            document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');
            // Show target content
            const target = document.getElementById(`tab_${tabName}`);
            if(target) target.style.display = 'block';
            
            // Update buttons
            document.querySelectorAll('.mode-tab').forEach(el => el.classList.remove('active'));
            // Since we are calling this from onclick, 'event' is available globally in inline handlers,
            // but safer to find button by text or data attribute if possible. 
            // Here assuming standard usage:
            if(event && event.currentTarget) event.currentTarget.classList.add('active');

            if (tabName === 'transit') {
                app.transit.init('m');
            }
        },
        
        // handleSearch removed - replaced by event listener in init()
        handleSearch: function(pfx) {
             // Legacy placeholder
        }
    },

    // --- 4. UTILS ---
    toggleTheme: function() {
        const root = document.documentElement;
        const newTheme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', newTheme);
        localStorage.setItem('vedic_theme', newTheme);
    },

    setManualLocation: function(pfx, name, lat, lon, tz) {
        // Updated to use 'm_city' ID
        const searchInput = document.getElementById(`${pfx}_city`);
        const latInput = document.getElementById(`${pfx}_lat`);
        const lonInput = document.getElementById(`${pfx}_lon`);
        const tzInput = document.getElementById(`${pfx}_tz`);
        
        if(searchInput) searchInput.value = name;
        if(latInput) { latInput.value = lat; latInput.dataset.val = lat; }
        if(lonInput) { lonInput.value = lon; lonInput.dataset.val = lon; }
        if(tzInput) tzInput.value = tz;
    },

    // --- 5. TRANSIT MODULE (FIXED) ---
    transit: {
        vargaData: [],
        timelineData: [],
        currentSegmentIdx: 0,
        currentLens: 'MOON',

        init: function(pfx) {
            // --- FIX: ROBUSTNESS CHECK ---
            if (typeof TransitEngine === 'undefined') {
                console.error("TransitEngine not loaded.");
                return;
            }

            try {
                const dobRaw = document.getElementById(`${pfx}_dob`).value;
                if (!dobRaw) return;

                // Re-calc Birth Data for Varga Chart (D1, D9, etc)
                const dateStr = document.getElementById(`${pfx}_dob`).value;
                const timeStr = document.getElementById(`${pfx}_tob`).value;
                
                const latInput = document.getElementById(`${pfx}_lat`);
                const lonInput = document.getElementById(`${pfx}_lon`);
                const lat = parseFloat(latInput.dataset.val || latInput.value || 28.6139);
                const lon = parseFloat(lonInput.dataset.val || lonInput.value || 77.2090);
                const tz = parseFloat(document.getElementById(`${pfx}_tz`).value || 5.5);

                const [y, m, d] = dateStr.split('-').map(Number);
                const [h, min] = timeStr.split(':').map(Number);
                const localMs = Date.UTC(y, m-1, d, h, min, 0);
                const utcMs = localMs - (tz * 3600000);
                const birthUtc = new Date(utcMs);

                const ayan = VedicEngine.getAyanamsa(birthUtc);

                // Calc Vargas (Returns array of objects: {code, lagna, moon...})
                this.vargaData = VedicEngine.calculateVargaSet(birthUtc, lat, lon, ayan, 0);
                
                // Generate Timeline (Lazy Load or Refresh if TP Date Changed)
                if (this.timelineData.length === 0) {
                    const startDate = app.tpDate || new Date();
                    this.timelineData = TransitEngine.generateTimeline(startDate);
                }
                
                this.renderTimeline();
                this.renderGrid();
            } catch (e) {
                console.error("Transit Init Error:", e);
            }
        },

        renderTimeline: function() {
            // FIX: Targeted ID 'timeline' instead of 'transit-timeline'
            const container = document.getElementById('timeline');
            if(!container) return;
            container.innerHTML = '';

            this.timelineData.forEach((seg, idx) => {
                const div = document.createElement('div');
                // FIX: Used 'time-segment' class to match CSS
                div.className = `time-segment ${idx === this.currentSegmentIdx ? 'active' : ''}`;
                div.onclick = () => {
                    this.currentSegmentIdx = idx;
                    this.renderTimeline(); // Re-render to update active class
                    this.renderGrid();     // Update grid based on new time
                };
                
                div.innerHTML = `
                    <span class="date">${seg.date}</span>
                    <span class="navamsa" style="display:block; font-size:0.75rem; color:var(--text-muted)">
                        Saturn in ${SIGNS[seg.navamsa]} (D9)
                    </span>
                `;
                container.appendChild(div);
            });
        },

        setLens: function(lens) {
            this.currentLens = lens;
            // Update UI buttons
            document.querySelectorAll('.lens-btn').forEach(b => {
                b.classList.remove('active');
                if (b.innerText === lens) b.classList.add('active');
            });
            this.renderGrid();
        },

        renderGrid: function() {
            // FIX: Targeted ID 'grid' instead of 'varga-grid'
            const grid = document.getElementById('grid');
            if(!grid || this.vargaData.length === 0) return;
            
            const currentTransit = this.timelineData[this.currentSegmentIdx];
            if(!currentTransit) return;

            grid.innerHTML = '';
            
           // ... inside app.js -> transit -> renderGrid ...

this.vargaData.forEach(v => {
    const refSign = v[this.currentLens.toLowerCase()];
    const isHit = TransitEngine.checkKantaka(currentTransit.navamsa, refSign);
    
    const card = document.createElement('div');
    card.className = `varga-card ${isHit ? 'is-danger' : ''}`;
    
    if (isHit) {
        card.onclick = () => this.showDiagnosis(v, currentTransit.navamsa);
    }

    // UPDATED HTML TEMPLATE
    card.innerHTML = `
        <div class="card-title" style="display:flex; justify-content:space-between; align-items:start;">
            <div style="text-align:left;">
                <span style="display:block; font-size:1.2rem; line-height:1;">${v.code}</span>
                <span style="display:block; font-size:0.65rem; color:var(--text-muted); text-transform:uppercase; margin-top:2px;">
                    ${v.desc}
                </span>
            </div>
            ${isHit ? '<span title="Thorn Detected" style="font-size:1.2rem;">⚠️</span>' : ''}
        </div>
        
        <div class="v-body" style="margin-top:12px;">
            <div class="muted" style="font-size:0.8rem; margin-bottom:4px;">
                Ref (${this.currentLens}): <strong>${SIGNS[refSign]}</strong>
            </div>
            ${isHit 
                ? '<div class="thorn-alert">Thorn Detected</div>' 
                : '<div style="font-size:0.75rem; color:var(--accent); font-weight:700; opacity:0.7;">Safe</div>'
            }
        </div>
    `;
    grid.appendChild(card);
});
        },

        showDiagnosis: function(v, satNav) {
            const remedy = TransitEngine.getRemedy(v.code);
            
            document.getElementById('m-title').innerText = `${v.code} Analysis`;
            document.getElementById('m-diagnosis').innerText = 
                `Saturn is currently in ${SIGNS[satNav]} (Navāṃśa). 
                 This aspects the 10th house from your ${this.currentLens} (${SIGNS[v[this.currentLens.toLowerCase()]]}) in the ${v.code} chart.`;
            
            document.getElementById('m-deity').innerText = `${remedy.deity} ${remedy.icon}`;
            document.getElementById('m-reason').innerText = remedy.desc;
            document.getElementById('m-mantra').innerText = remedy.mantra;
            document.getElementById('modal').style.display = 'flex';
        }
    },

    nudgeTime: function(pfx, seconds) {
        const input = document.getElementById(`${pfx}_tob`);
        if(!input) return;
        const [h, m, s] = input.value.split(':').map(Number);
        const date = new Date();
        date.setHours(h, m, (s || 0) + seconds);
        input.value = [
            date.getHours().toString().padStart(2, '0'),
            date.getMinutes().toString().padStart(2, '0'),
            date.getSeconds().toString().padStart(2, '0')
        ].join(':');
        this.calculate(pfx);
    }
};

document.addEventListener('DOMContentLoaded', () => app.init());