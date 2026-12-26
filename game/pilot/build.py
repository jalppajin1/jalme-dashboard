"""game/ 원본에서 매장 테스트용 서버 파일을 만든다.
사용: python3 build.py <출력 app 폴더> <직원 열쇠 해시> <대표 열쇠 해시>"""
import pathlib, shutil, sys
here = pathlib.Path(__file__).parent; game = here.parent; app = pathlib.Path(sys.argv[1])
pub = app / 'public/g'; src = app / 'src/pilot'; pub.mkdir(parents=True, exist_ok=True); src.mkdir(parents=True, exist_ok=True)
for f in ['style.css', 'art.js', 'game.js', 'banjuki.png', 'cloud.png', 'logo.png', 'icon.png']: shutil.copy(game / f, pub)
for f in ['pilot.js', 'admin.css']: shutil.copy(here / f, pub)
(pub / 'manifest.webmanifest').write_text((game / 'manifest.webmanifest').read_text().replace('"./"', '"/"'))
page = (game / 'index.html').read_text()
page = page.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="/g/">', 1).replace('<script src="game.js">', '<script src="pilot.js"></script>\n<script src="game.js">', 1)
page = page.replace('<button id="alt" hidden></button>', '<button id="alt" hidden></button>\n    <small class="priv">쿠폰과 이용 횟수 확인을 위해 이 기기에 익명 번호를 저장해요. 이름이나 전화번호는 받지 않아요.</small>', 1)
assert page.count('pilot.js') == 1 and page.count('class="priv"') == 1
(src / 'game.html').write_text(page)
for f in ['staff.html', 'report.html']: shutil.copy(here / f, src)
(src / 'pilot.ts').write_text((here / 'pilot.ts').read_text().replace('__STAFF_HASH__', sys.argv[2]).replace('__OWNER_HASH__', sys.argv[3]))
(app / 'migrations').mkdir(exist_ok=True); shutil.copy(here / 'schema.sql', app / 'migrations/0002_pilot.sql'); shutil.copy(here / 'schema2.sql', app / 'migrations/0003_rank.sql')
