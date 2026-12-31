"""Build only from the four SEC financial statement data ZIPs and GeoNames cities15000.zip specified in README."""
import csv,io,json,sys,zipfile
from pathlib import Path
from decimal import Decimal
base=Path(sys.argv[1])
dest=Path(__file__).resolve().parents[1]/'lib'
def save(name,rows):
    print(name,len(rows),flush=True)
    (dest/(name+'.json')).write_text('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in rows)+'\n]')
def lines(z,file):
    return io.TextIOWrapper(z.open(file),encoding='utf-8-sig')
with zipfile.ZipFile(base/'geo.zip') as z:
    places=sorted([r[2],r[8],r[4],r[5],r[0],r[10],r[1]] for r in csv.reader(lines(z,'cities15000.txt'),delimiter='\t',quoting=csv.QUOTE_NONE))
    save('cities',places)
issuers={}
for q in ('2025q4','2026q1','2026q2','2026q3'):
 with zipfile.ZipFile(base/(q+'.zip')) as z:
    filings={}
    for r in csv.DictReader(lines(z,'sub.txt'),delimiter='\t',quoting=csv.QUOTE_NONE):
        if r['form'] in ('10-K','20-F','40-F') and r['fp']=='FY':
            filings[r['adsh']]=[r,{}]
    for line in z.open('num.txt'):
        if not (b'\tAssets\t' in line or b'\tLiabilities\t' in line or b'\tRevenues\t' in line or b'\tNetIncomeLoss\t' in line or b'\tProfitLoss\t' in line): continue
        adsh,tag,version,date,quarters,unit,seg,coreg,value,*_=line.decode().rstrip('\r\n').split('\t')
        if adsh not in filings or seg or coreg or not value or not version.startswith(('us-gaap/','ifrs-full/')): continue
        r,metrics=filings[adsh]
        if date!=r['period'] or len(unit)!=3 or not unit.isupper(): continue
        if quarters!=('0' if tag in ('Assets','Liabilities') else '4'):continue
        metrics.setdefault(tag,set()).add(unit+' '+format(Decimal(value).normalize(),'f'))
    for r,metrics in filings.values():
        vals={k:next(iter(v)) for k,v in sorted(metrics.items()) if len(v)==1}
        row=[r[k] for k in ('name','cik','form','period','filed','adsh','sic','countryinc','countryba','cityba','stprba')]+[vals]
        prev=issuers.get(row[1])
        if not prev or row[3:6]>prev[3:6]:issuers[row[1]]=row
    print(q,len(issuers),flush=True)
save('filings',sorted(issuers.values()))
countries=json.load(open(base/'coun.json'))[1]
population={r['countryiso3code']:r['value'] for r in json.load(open(base/'pop.json'))[1] if r['value'] is not None}
save('economies',sorted([c['iso2Code'],c['id'],c['name'],c['region']['value'].strip(),population[c['id']]] for c in countries if c['region']['value']!='Aggregates' and c['id'] in population))
