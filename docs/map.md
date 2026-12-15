# Síťová mapa

Terminál ukazuje dvanáct cílů. Přednost mají probíhající akce, soupeř v souboji, útočník a otevřená spojení. Světlý čtverec označuje server, červený kosočtverec hackera a monitor tvůj počítač.

V části **Servery** je 512 serverů rozdělených do 18 oblastí. Číslo v rámečku udává počet uzlů, které odpovídají filtrům adresáře. Kliknutím na číslo otevřeš oblast. Šipky vedle názvu oblasti přepínají stránky po devíti cílech. Pokud zbývá jediný uzel, mapa otevře rovnou jeho detail. Tlačítkem **Mapa** nebo klávesou **Esc** se vrátíš k přehledu oblastí.

Každá oblast obsahuje i servery první úrovně. Chceš-li procházet jen jednu oblast, zadej do vyhledávání její jméno, třeba „Kalifornie“. Zvolené řazení adresáře se projeví i na mapě.

## Podklad

Podkladem pro [bodovou mapu světa](../src/earth.svg) je vrstva [Land v měřítku 1 : 110 milionům](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson) projektu [Natural Earth](https://www.naturalearthdata.com/about/) (public domain). Obrysy pevniny jsou převedené na body s rozestupem 2° v rozsahu od 88° s. š. do 56° j. š. Souřadnice herních uzlů i spojení mezi nimi jsou smyšlené.
