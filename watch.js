const fs = require('fs');
const { exec } = require('child_process');
const path = require('path');

const EXCEL_FILE = "Truva Dashboard Feb'26.xlsx";
const EXPORT_SCRIPT = "export_data.js";

console.log(`🚀 Automation Active! Watching for changes in ${EXCEL_FILE}...`);

let timeout;
fs.watch(path.resolve(__dirname, EXCEL_FILE), (eventType, filename) => {
    if (filename && eventType === 'change') {
        // Debounce to prevent multiple triggers (Excel saves can be noisy)
        clearTimeout(timeout);
        timeout = setTimeout(() => {
            console.log(`\n📄 Change detected in ${EXCEL_FILE}. Updating dashboard data...`);

            exec(`node ${EXPORT_SCRIPT}`, (error, stdout, stderr) => {
                if (error) {
                    console.error(`❌ Error running export: ${error.message}`);
                    return;
                }
                if (stderr) {
                    console.error(`⚠️ Export Warning: ${stderr}`);
                }
                console.log(`✅ Dashboard data updated successfully!`);
                console.log(stdout);
            });
        }, 500); // 500ms debounce
    }
});
