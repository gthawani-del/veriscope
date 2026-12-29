// Values follow the year sequence in each report (default FY26, FY25).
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
  },
  {
    name: 'Tata Motors Limited (commercial vehicles)',
    aliases: ['tata motors','tml commercial vehicles'],
    years: [2026],
    scope: 'Formerly TML Commercial Vehicles. After the 1 October 2025 demerger, not comparable with the earlier whole group. The prior reporting period was a partial year.',
    url: 'https://cv.tatamotors.com/assets/cv/files/AnnualReportFY26.pdf#page=117',
    source: 'Annual report FY2026, consolidated financial highlights, printed page 115',
    metrics: {
      'Revenue from operations': [83855],
      'Profit before tax': [4663],
      'Profit for the year': [3030]
    }
  },
  {
    name: 'Tata Motors (pre-demerger group)',
    aliases: ['tata motors'],
    years: [2025,2024],
    scope: 'Historical consolidated group, including passenger and commercial vehicles. Not comparable with the current commercial vehicle company.',
    url: 'https://cv.tatamotors.com/assets/cv/files/2025-09/tata-motor-IAR-2024-25.pdf#page=154',
    source: '80th integrated annual report, board financial highlights, PDF page 154',
    metrics: {
      'Revenue from operations': [439695,434016],
      'Operating profit': [65848,68831],
      'Other income': [6244,5692]
    }
  },
  {
    name: 'HDFC Bank Limited',
    aliases: ['hdfc bank','hdfcbank'],
    currency: 'INR',
    url: 'https://www.sec.gov/Archives/edgar/data/1144967/000119312526322004/d88195d20f.htm',
    source: 'Form 20-F FY2026, consolidated statements of income, F-7',
    metrics: {
      'Total revenue, net': [2327345.3,2190128.1],
      'Net interest revenue': [1499769.5,1404485.6],
      'Net income attributable to HDFC Bank shareholders': [704793.4,673508.3]
    }
  },
  {
    name: 'Microsoft Corporation',
    aliases: ['microsoft','microsoft corporation','microsoft corp','microsoft corp.','msft'],
    currency: 'USD',
    june: true,
    url: 'https://www.microsoft.com/investor/reports/ar26/index.html',
    source: 'Annual report 2026, summary results of operations',
    metrics: {
      Revenue: [331839,281724],
      'Gross margin': [225465,193893],
      'Operating income': [155237,128528],
      'Net income': [133749,101832]
    }
  },
  {
    name: 'Toyota Motor Corporation',
    aliases: ['toyota','toyota motor','toyota motor corporation'],
    currency: 'JPY',
    url: 'https://global.toyota/pages/global_toyota/ir/financial-results/2026_4q_summary_en.pdf#page=2',
    source: 'FY2026 consolidated financial summary, PDF page 2',
    metrics: {
      'Sales revenues': [50684952,48036704],
      'Operating income': [3766216,4795586],
      'Net income attributable to Toyota Motor Corporation': [3848098,4765086]
    }
  }
];

function amount(value,currency){
  if(currency) return currency+' '+value.toLocaleString('en-US')+' million';
  return '₹'+value.toLocaleString('en-IN')+' crore';
}

export async function financial(query) {
  const key = query.trim().toLowerCase().replace(/\s+/g,' ').replace(/ (limited|ltd)\.?$/, '');
  return reports.filter(r=>r.aliases.includes(key)).flatMap(report=>
    (report.years ?? [2026, 2025]).map((year,i) => ({
      title: report.name + ' · Consolidated FY' + year,
      url: report.url,
      asOf: year + (report.june ? '-06-30' : '-03-31'),
      fields: {
        'Year ended': (report.june ? '30 June ' : '31 March ') + year,
        ...(report.scope ? {Scope:report.scope} : {}),
        ...Object.fromEntries(Object.entries(report.metrics).map(([label,values]) =>
          [label, amount(values[i],report.currency)])),
        'Issuer snapshot': report.source
      }
    })));
}
