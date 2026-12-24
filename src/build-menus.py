"""Write the public text menus from the localized, published price tables."""
from html import escape
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
LANGS = {"en": "English", "ko": "한국어", "zh": "中文", "ja": "日本語", "vi": "Tiếng Việt"}


def menu_file(lang):
    return "ai.html" if lang == "en" else f"ai-{lang}.html"


for lang in LANGS:
    home = "/" if lang == "en" else f"/{lang}/"
    source = (ROOT / home.strip("/") / "index.html").read_text()
    section = '<section id="prices"' + source.split('<section id="prices"', 1)[1].split("</section>", 1)[0] + "</section>"
    menu = ET.fromstring(section)
    title = "Suzy Nails &amp; Foot Massage — " + escape(menu.find(".//h2").text)
    nav = " · ".join(f'<a lang="{code}" href="{menu_file(code)}">{name}</a>' for code, name in LANGS.items())
    lines = [f'<!doctype html><html lang="{lang}"><meta charset="utf-8">',
             '<meta name="viewport" content="width=device-width, initial-scale=1">',
             f'<title>{title}</title><main><h1>{title}</h1>',
             '<p>수지네일 Suzy Nails &amp; Foot Massage<br>109 Trần Phú, Hải Châu, Đà Nẵng 550000</p>', f'<nav>{nav}</nav>',
             f'<p>{escape(menu.find(".//p").text)}</p>']
    for button in menu.findall(".//button"):
        lines.extend([f"<h2>{escape(button.text)}</h2>", "<ul>"])
        group = menu.find(f'.//div[@id="{button.attrib["data-t"]}"]')
        for row in group.findall("div"):
            label, price = row.findall("span")
            name = label.text or label.find("span").text
            amount = escape("".join(price.itertext()) if len(price) == 0 else price.find("span[@class='cur']/span").tail.strip())
            description = label.find("small")
            detail = "" if description is None else f"<br>{escape(description.text)}"
            lines.append(f"<li>{escape(name)} — {amount}{detail}</li>")
        lines.append("</ul>")
    contact = source.split('data-i="ct_title">', 1)[1].split("<", 1)[0]
    lines.append(f'<p><a href="{home}#contact">{contact}</a></p></main></html>')
    (ROOT / menu_file(lang)).write_text("\n".join(lines) + "\n")
