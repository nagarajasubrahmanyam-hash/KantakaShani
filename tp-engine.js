const TPEngine = {
    /**
     * Finds the high-precision TP moment
     * Refactored to match app.js call signature
     * @param {Object} birthData - { sunLon, moonLon, month, day }
     * @param {number} targetYear - The year to calculate for
     */
    calculateTP: function(birthData, targetYear) {
        // Calculate Natal Displacement (Moon - Sun)
        const natalDisp = (birthData.moonLon - birthData.sunLon + 360) % 360;
        
        // 1. Initial Guess: Same Month/Day in Target Year
        // Note: birthData.month is 1-based from app.js inputs
        let currentGuess = new Date(targetYear, birthData.month - 1, birthData.day);
        
        // 2. Iterative refinement (Converge on exact Tithi angle)
        for(let i=0; i < 5; i++) { 
            let pos = AstroWrapper.getPositions(currentGuess);
            let sun = pos.find(p => p.name === "Sun").lon;
            let moon = pos.find(p => p.name === "Moon").lon;
            let currentDisp = (moon - sun + 360) % 360;
            
            let error = natalDisp - currentDisp;
            // Handle 360-degree wrap-around optimization
            if (error > 180) error -= 360;
            if (error < -180) error += 360;

            // Adjust time: Moon moves ~12 deg/day vs Sun ~1 deg/day relative diff ~0.5 deg/hour
            let adjustmentHours = error / 0.5; 
            currentGuess = new Date(currentGuess.getTime() + adjustmentHours * 3600000);
        }
        
        return { start: currentGuess };
    }
};