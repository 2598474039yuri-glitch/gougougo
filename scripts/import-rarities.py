"""Import only Sheet1 J rarity values; never change prices, stock or space."""
from pathlib import Path
from collections import Counter
import json,sys,openpyxl
root=Path(__file__).resolve().parent.parent
source=Path(sys.argv[1])
w=openpyxl.load_workbook(source,read_only=True,data_only=True)
sheet=w['Sheet1']
assert sheet.cell(2,10).value=='商品稀有度'
rarities={}
for row in sheet.iter_rows(min_row=3,values_only=True):
 if not row[0]:continue
 pid=row[0];rarity=str(row[9]).strip().upper()
 assert pid not in rarities,f'Duplicate ID: {pid}'
 assert rarity in ['C','UC','R','SR','SSR','UR','LR','SP'],(pid,rarity)
 rarities[pid]=rarity
p=root/'data/products.js'
products=json.loads(p.read_text(encoding='utf-8-sig').split('=',1)[1].strip().rstrip(';'))
assert len(rarities)==800 and set(rarities)=={p['id'] for p in products}
before=[{k:v for k,v in p.items() if k!='rarity'} for p in products]
for item in products:item['rarity']=rarities[item['id']]
p.write_text('const PRODUCTS = '+json.dumps(products,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
saved=json.loads(p.read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
assert before==[{k:v for k,v in p.items() if k!='rarity'} for p in saved]
report={'source':str(source),'sheet':'Sheet1','range':'A3:J802','count':len(saved),'rarities':dict(Counter(rarities.values())),'stockTotal':sum(p['stock'] for p in saved)}
(root/'data/rarity-import-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False))
