"""Run focused local browser recognition with generated image receipts (not physical photos)."""
from pathlib import Path
from io import BytesIO
from threading import Thread
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path=='/ocr-test':
            data=b"""<!doctype html><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'"><form><input name="amount"><input name="date"><input name="price"><input name="liters"><button type="button" data-mode="amount">Amount mode</button><button type="button" data-mode="liters">Quantity mode</button><button class="primary" type="submit">Save</button></form><script src="/assets/vendor/receipt-ocr/tesseract.min.js"></script><script src="/assets/receipt-image-ocr.js"></script><script src="/assets/receipt-image-ui.js"></script><script src="/assets/receipt-review.js"></script>"""
            self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(data)
        else: super().do_GET()
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
def receipt(lines,rtl=False):
    im=Image.new('RGB',(1000,420),'white')
    draw=ImageDraw.Draw(im);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',48)
    for i,line in enumerate(lines):draw.text((950 if rtl else 50,35+i*90),line,font=font,fill='black',anchor='ra' if rtl else 'la',direction='rtl' if rtl else 'ltr')
    b=BytesIO();im.save(b,format='PNG');return b.getvalue()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        page=browser.new_page();outside=[]
        def route(r):
            if r.request.url.startswith(base+'/'):r.continue_()
            else:outside.append(r.request.url);r.abort()
        page.route('**/*',route)
        page.on('pageerror',lambda err:print('pageerror',str(err)[:250]))
        for lang,lines in [('en',['FUEL RECEIPT','Total: 450.00','Date: 2026-12-16']),('ar',['فاتورة وقود','الإجمالي: 450.00','التاريخ: 2026-12-16'])]:
            page.goto(base+'/ocr-test')
            page.evaluate("""lang=>{TablohReceiptReview.attach(document.querySelector('form'),{kind:lang==='ar'?'fuel':'expense',language:lang});document.querySelector('details').open=true}""",lang)
            page.locator('input[type=file]').set_input_files({'name':'receipt.png','mimeType':'image/png','buffer':receipt(lines,lang=='ar')})
            page.wait_for_function("() => document.querySelector('textarea').value.length > 0",timeout=90000)
            recognized=page.locator('textarea').input_value(); print(lang,repr(recognized))
            fields=page.evaluate("TablohReceiptReview.extract(document.querySelector('textarea').value).fields")
            assert fields.get('amount')==450,fields
            assert page.locator('input[name=amount]').input_value()==''
            page.get_by_role('button',name='Extract fields' if lang=='en' else 'استخراج الحقول').click()
            page.locator('details label').filter(has_text='Amount:' if lang=='en' else 'المبلغ:').locator('input').check()
            page.locator('details label').filter(has_text='Date:' if lang=='en' else 'التاريخ:').locator('input').check()
            page.get_by_role('button',name='Apply selected fields to form' if lang=='en' else 'انقل الحقول المحددة إلى النموذج').click()
            assert float(page.locator('input[name=amount]').input_value())==450
            assert page.locator('input[name=date]').input_value()=='2026-12-16'
            print('PASS',lang,'actual WASM recognition, staged review and selected fields applied')
        assert not outside,outside
        browser.close()
finally:server.shutdown()
