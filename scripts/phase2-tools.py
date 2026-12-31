"""CPU-only local evidence CLI. No network, persistent DB or arbitrary SQL."""
import argparse
import csv
from decimal import Decimal, InvalidOperation
import hashlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

def read_input(path, limit):
    p=Path(path)
    if not p.is_file() or p.stat().st_size>limit:
        raise ValueError("Input must be a regular file within the size limit.")
    with p.open("rb") as stream:
        data=stream.read(limit+1)
    if not data or len(data)>limit:
        raise ValueError("Input is empty or too large.")
    return data

def tesseract_info():
    binary=shutil.which("tesseract")
    try:
        if not binary: raise ValueError("Install Tesseract and English language data.")
        version=subprocess.run([binary,"--version"],capture_output=True,text=True,check=True,timeout=5).stdout.splitlines()[0]
        languages=subprocess.run([binary,"--list-langs"],capture_output=True,text=True,check=True,timeout=5).stdout.splitlines()
        from PIL import Image
        return {"available":"eng" in languages,"version":version,"english":"eng" in languages}
    except (OSError,ValueError,ImportError,subprocess.SubprocessError) as e:
        return {"available":False,"reason":str(e)}

def duckdb_info():
    try:
        import duckdb
        return {"available":True,"version":duckdb.__version__}
    except ImportError:
        return {"available":False,"reason":"Install duckdb==1.4.3 in a local Python environment."}

def evidence(tool,data,result):
    return {"tool":tool,"mode":"local-cli","inputSha256":hashlib.sha256(data).hexdigest(),"result":result}

def ocr(path):
    from PIL import Image
    data=read_input(path,4*1024*1024)
    # Reject huge compressed images before decoding; normalize metadata-free pixels.
    with Image.open(io.BytesIO(data)) as image:
        if image.format not in {"PNG","JPEG"} or image.width*image.height>8000000:
            raise ValueError("Use a PNG/JPEG up to eight megapixels.")
        image.load()
        pixels=image.convert("RGB")
    info=tesseract_info()
    if not info["available"]: raise ValueError("Tesseract with English and Pillow required.")
    with tempfile.TemporaryDirectory() as temp:
        clean=Path(temp)/"image.png"
        pixels.save(clean)
        proc=subprocess.run([shutil.which("tesseract"),str(clean),"stdout","-l","eng","--psm","6"],env={**os.environ,"OMP_THREAD_LIMIT":"1"},capture_output=True,text=True,check=True,timeout=30)
    if len(proc.stdout)>50000: raise ValueError("OCR output exceeds 50,000 characters.")
    return evidence("tesseract",data,{"text":proc.stdout.strip(),"version":info["version"]})

def analytics(path):
    data=read_input(path,1024*1024)
    rows=[]
    reader=csv.reader(io.StringIO(data.decode("utf-8-sig"),newline=""),strict=True)
    if next(reader,None)!=["category","amount"]: raise ValueError("CSV header must be category,amount.")
    for row in reader:
        if len(rows)>=10000 or len(row)!=2 or not 1<=len(row[0])<=100 or any(ord(c)<32 for c in row[0]) or not re.fullmatch(r"[+-]?\d{1,12}(?:\.\d{1,2})?",row[1]):
            raise ValueError("CSV requires at most 10,000 rows, category text, and finite decimal amounts (max 12+2 digits).")
        rows.append((row[0],Decimal(row[1])))
    import duckdb
    conn=duckdb.connect(":memory:",config={"threads":1,"memory_limit":"64MB","enable_external_access":False,"max_temp_directory_size":"0B"})
    try:
        conn.execute("CREATE TABLE records(category VARCHAR, amount DECIMAL(14,2))")
        conn.executemany("INSERT INTO records VALUES (?,?)",rows) if rows else None
        result=conn.execute("SELECT category, COUNT(*), SUM(amount) FROM records GROUP BY category ORDER BY category LIMIT 201").fetchall()
        if len(result)>200: raise ValueError("Too many categories (maximum 200).")
        return evidence("duckdb",data,{"groups":[{"category":cat,"count":count,"total":str(total)} for cat,count,total in result],"version":duckdb.__version__})
    finally:
        conn.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="action",required=True)
    sub.add_parser("preflight")
    for action in ("ocr","analytics"):
        sub.add_parser(action).add_argument("path")
    args=parser.parse_args()
    try:
        result={"tesseract":tesseract_info(),"duckdb":duckdb_info()} if args.action=="preflight" else globals()[args.action](args.path)
        print(json.dumps(result,ensure_ascii=True))
    except Exception as e:
        print(f"Tool error: {e}",file=sys.stderr)
        return 1
    return 0
if __name__=="__main__":
    sys.exit(main())
