"""Actual CPU tests; install CLI dependencies first. No external network."""
import hashlib, json, os, pathlib, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont
script = pathlib.Path(__file__).with_name("phase2-tools.py")
def invoke(*args, success=True):
    p = subprocess.run([sys.executable,str(script),*map(str,args)],capture_output=True,text=True,timeout=40)
    assert (p.returncode==0)==success, (p.returncode,p.stdout,p.stderr)
    return json.loads(p.stdout) if success else p.stderr
with tempfile.TemporaryDirectory() as d:
    d=pathlib.Path(d)
    image=d/"sample.png"
    im=Image.new("RGB",(750,150),"white")
    ImageDraw.Draw(im).text((20,22),"VERISCOPE 2026",fill="black",font=ImageFont.truetype("DejaVuSans.ttf",48))
    im.save(image)
    data=d/"sample.csv";data.write_text("category,amount\nAlpha,10.25\nBeta,4.5\nAlpha,2.75\n")
    probe=invoke("preflight"); assert probe["tesseract"]["available"] and probe["duckdb"]["available"],probe
    ocr=invoke("ocr",image); assert "VERISCOPE 2026" in ocr["result"]["text"],ocr
    analytics=invoke("analytics",data)
    assert analytics["result"]["groups"]==[{"category":"Alpha","count":2,"total":"13.00"},{"category":"Beta","count":1,"total":"4.50"}],analytics
    for sample,result in [(image,ocr),(data,analytics)]:
        assert result["inputSha256"]==hashlib.sha256(sample.read_bytes()).hexdigest()
    invalid=d/"bad.csv";invalid.write_text("category,amount\nA,NaN\n")
    invoke("analytics",invalid,success=False)
    invoke("ocr",data,success=False)
    print(json.dumps({"preflight":probe,"ocr":ocr,"analytics":analytics,"invalid_inputs":"rejected"},indent=2))
