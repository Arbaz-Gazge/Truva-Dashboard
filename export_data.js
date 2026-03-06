const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

const filename = "Truva Dashboard Feb'26.xlsx";
const filepath = path.resolve(__dirname, filename);

console.log(`Exporting data from ${filename}...`);

const workbook = XLSX.readFile(filepath);

function getSheetData(sheetName) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) return [];
    return XLSX.utils.sheet_to_json(sheet);
}

function excelDateToJSDate(serial) {
    if (!serial || isNaN(serial)) return serial;
    // Excel base date is Dec 30, 1899
    const date = new Date((serial - 25569) * 86400 * 1000);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const masterFeb = getSheetData('Master Feb');

const stats = {
    totalLeads: masterFeb.length,
    qualifiedLeads: 0,
    totalTalkTime: 0,
    leadsBySource: {},
    leadsByCampaign: {},
    dispositionCounts: {},
    agentPerformance: {},
    weeklyTrends: {}
};

masterFeb.forEach(row => {
    const isQual = [row['DISPOSITION'], row['Final Status'], row['Dialer Lead Status']]
        .some(v => v && String(v).toLowerCase().includes('qualified'));
    if (isQual) stats.qualifiedLeads++;

    const tt = parseFloat(row['TALK TIME']) || 0;
    stats.totalTalkTime += tt;

    const source = row['Source'] || 'Other';
    stats.leadsBySource[source] = (stats.leadsBySource[source] || 0) + 1;

    const campaign = row['CAMPAIGN'] || 'Direct';
    stats.leadsByCampaign[campaign] = (stats.leadsByCampaign[campaign] || 0) + 1;

    const disp = row['DISPOSITION'] || 'No Response';
    stats.dispositionCounts[disp] = (stats.dispositionCounts[disp] || 0) + 1;

    const agent = row['AGENT NAME'] || row['AGENT ID'] || 'System';
    if (!stats.agentPerformance[agent]) {
        stats.agentPerformance[agent] = { calls: 0, talkTime: 0, qualified: 0 };
    }
    stats.agentPerformance[agent].calls++;
    stats.agentPerformance[agent].talkTime += tt;
    if (isQual) stats.agentPerformance[agent].qualified++;

    const week = row['Week_1'] || row['Week'] || 'Other';
    stats.weeklyTrends[week] = (stats.weeklyTrends[week] || 0) + 1;
});

const avgTalkTime = stats.totalLeads > 0 ? (stats.totalTalkTime / stats.totalLeads) : 0;

const processedData = {
    summary: {
        totalLeads: stats.totalLeads,
        qualifiedLeads: stats.qualifiedLeads,
        avgTalkTime: avgTalkTime.toFixed(1) + 's',
        conversionRate: stats.totalLeads > 0 ? ((stats.qualifiedLeads / stats.totalLeads) * 100).toFixed(1) + '%' : '0%'
    },
    sources: {
        labels: Object.keys(stats.leadsBySource),
        values: Object.values(stats.leadsBySource)
    },
    campaigns: {
        labels: Object.keys(stats.leadsByCampaign),
        values: Object.values(stats.leadsByCampaign)
    },
    dispositions: {
        labels: Object.keys(stats.dispositionCounts),
        values: Object.values(stats.dispositionCounts)
    },
    agents: {
        labels: Object.keys(stats.agentPerformance),
        calls: Object.values(stats.agentPerformance).map(a => a.calls),
        qualified: Object.values(stats.agentPerformance).map(a => a.qualified)
    },
    weekly: {
        labels: Object.keys(stats.weeklyTrends).sort(),
        values: Object.keys(stats.weeklyTrends).sort().map(k => stats.weeklyTrends[k])
    },
    recentLeads: masterFeb.slice(0, 100).map(r => ({
        id: r['UNIQUE ID'],
        name: r['Buyer Name'] || (r['FIRST NAME'] ? `${r['FIRST NAME']} ${r['LAST NAME'] || ''}` : 'Customer'),
        phone: r['MOBILE NO'],
        status: r['DISPOSITION'] || r['Final Status'] || 'New',
        agent: r['AGENT NAME'] || 'System',
        time: excelDateToJSDate(r['CALL TIME'])
    })),
    lastUpdated: new Date().toISOString()
};

fs.writeFileSync('dashboard_data.json', JSON.stringify(processedData, null, 2));
console.log('Data exported to dashboard_data.json');
