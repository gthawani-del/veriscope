// Each pair is FY26 then FY25. Keep issuer-specific accounting labels intact.
const reports = [
  {
    name: 'Reliance Industries Limited',
    aliases: ['reliance industries','ril','l17110mh1973plc019786'],
    url: 'https://www.ril.com/sites/default/files/2026-04/24042026_Media_Release_RIL_Q4_FY2025-26_Financial_and_Operational_Performance.pdf#page=1',
    source: 'Consolidated results, 24 April 2026, page 1',
    metrics: {
      'Gross revenue': [1175919, 1071174],
      'EBITDA': [207911, 183422],
      'PAT before associates and JVs': [95610, 80787],
      'PAT including associates and JVs': [95754, 81309],
      'Net debt': [124717, 117083]
    }
  },
  {
    name: 'Infosys Limited',
    aliases: ['infosys','infy'],
    url: 'https://www.infosys.com/investors/reports-filings/annual-report/annual/documents/infosys-ar-26.pdf#page=287',
    source: 'Integrated Annual Report 2025–26, consolidated profit and loss, page 318',
    metrics: {
      'Revenue from operations': [178650, 162990],
      'Total income': [182972, 166590],
      'Profit before tax': [39995, 37608],
      'Profit for the year': [29474, 26750]
    }
  }
];

export async function financial(query) {
  const key = query.trim().toLowerCase().replace(/\s+/g,' ').replace(/ (limited|ltd)\.?$/, '');
  const report = reports.find(r => r.aliases.includes(key));
  if (!report) return [];
  return [2026, 2025].map((year,i) => ({
    title: report.name + ' · Consolidated FY' + year,
    url: report.url,
    asOf: year + '-03-31',
    fields: {
      'Year ended': '31 March ' + year,
      ...Object.fromEntries(Object.entries(report.metrics).map(([label,values]) =>
        [label, '₹' + values[i].toLocaleString('en-IN') + ' crore'])),
      'Issuer snapshot': report.source
    }
  }));
}
