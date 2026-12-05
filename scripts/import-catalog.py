"""Read the source workbook without modifying it; import validated game metadata."""
from pathlib import Path
from decimal import Decimal
from collections import Counter
import openpyxl,json,sys
root=Path(__file__).resolve().parent.parent
source=Path(sys.argv[1])
workbook=openpyxl.load_workbook(source,read_only=True,data_only=True)
assets={}
for directory in (root/'assets/products').iterdir():
 if not directory.is_dir(): continue
 category=directory.name.lstrip('0123456789')
 for image in directory.iterdir():
  if image.suffix.lower() not in ('.webp','.png'):continue
  assert image.stem not in assets, f'Duplicate image: {image.stem}'
  assets[image.stem]=(category,image.relative_to(root).as_posix())
products=[];seen=set();source_sum=Decimal(0)
for row in workbook['Sheet1'].iter_rows(min_row=3,values_only=True):
 if not any(x is not None for x in row):continue
 pid,category,subcategory,name,spec,price,*_=row
 assert pid not in seen, f'Duplicate ID: {pid}'
 assert pid in assets, f'Missing image: {pid}'
 assert category==assets[pid][0], f'Category mismatch: {pid}'
 assert all(isinstance(x,str) and x.strip() for x in (pid,category,subcategory,name,spec)), f'Missing text: {pid}'
 assert isinstance(price,(int,float)) and not isinstance(price,bool), f'Invalid price: {pid}'
 cents=Decimal(str(price))*100
 assert cents>0 and cents==cents.to_integral_value(), f'Invalid cents: {pid}'
 seen.add(pid);source_sum+=cents
 products.append(dict(id=pid,category=category,subcategory=subcategory,name=name,spec=spec,cents=int(cents),image=assets[pid][1]))
assert seen==set(assets), f'Unmatched assets: {set(assets)-seen}'
assert len(products)==800
products.sort(key=lambda p:p['id'])
old=json.loads((root/'data/products.js').read_text(encoding='utf-8-sig').split('=',1)[1].strip().rstrip(';'))
old_by_id={p['id']:p for p in old}
for product in products:
 for field in ('stock','space','rarity'):
  if field in old_by_id.get(product['id'],{}):product[field]=old_by_id[product['id']][field]
changed=[p['id'] for p in products if p['id'] in old_by_id and p['cents']!=old_by_id[p['id']]['cents']]
(root/'data/products.js').write_text('const PRODUCTS = '+json.dumps(products,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
(root/'data/待补充商品资料.json').write_text('[]\n',encoding='utf-8')
saved=json.loads((root/'data/products.js').read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
assert sum(p['cents'] for p in saved)==source_sum
report={'source':str(source),'sheet':'Sheet1','range':'A3:F802','count':len(saved),'categories':dict(Counter(p['category'] for p in saved)),'priceSumCents':int(source_sum),'changedExistingPrices':changed,'missingImages':0,'pending':0}
(root/'data/catalog-import-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False))
