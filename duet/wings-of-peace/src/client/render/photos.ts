/** This is a collection of separately attributed photographs. Source institutions
 * do not sponsor or endorse the game. The Bundesarchiv photo is an unmodified
 * stand-alone work, under CC BY-SA 3.0 DE. The other previews are resized only. */
export const RIGHTS={
  us:{label:'Public domain · US',href:'https://creativecommons.org/publicdomain/mark/1.0/'},
  jp:{label:'Public domain · JP/US',href:'https://creativecommons.org/publicdomain/mark/1.0/'},
  it:{label:'Public domain · IT/US',href:'https://creativecommons.org/publicdomain/mark/1.0/'},
  uk:{label:'Public domain · Crown copyright expired',href:'https://creativecommons.org/publicdomain/mark/1.0/'},
  by:{label:'CC BY 4.0',href:'https://creativecommons.org/licenses/by/4.0/'},
  sa:{label:'CC BY-SA 3.0 DE',href:'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en'},
  ogl:{label:'Contains public sector information licensed under the Open Government Licence v1.0',href:'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/1/'}
};
export interface Photo{
 title:string;author:string;license:keyof typeof RIGHTS;source:string;original?:string;
 left:boolean;frame?:[number,number,number];tilt?:number;
}
export const PHOTOS:Record<string,Photo>={
  "sh_tico": {
    "title": "USS Port Royal · CG 73",
    "author": "U.S. Navy / DM1 Carmen O. Hubbs · 2006 · NARA 6696259",
    "license": "us",
    "source": "https://commons.wikimedia.org/wiki/File%3AA_starboard_side_view_of_the_US_Navy_%28USN%29_Ticonderoga_Class_Guided_Missile_Cruiser_%28Aegis%29_USS_PORT_ROYAL_%28CG_73%29_shown_underway_off_the_California_%28CA%29_coastline._The_Port_Royal_i_-_DPLA_-_06cef92e97cd7491a033d531c2593863.jpeg",
    "original": "https://catalog.archives.gov/id/6696259",
    "left": false,
    "frame": [
      0.0222,
      0.9843,
      0.819
    ]
  },
  "sh_sejong": {
    "title": "ROKS Sejong the Great · 991",
    "author": "U.S. Navy / MC1 Brandon Raile · 2010",
    "license": "us",
    "source": "https://commons.wikimedia.org/wiki/File%3AROKS_Sejong_the_Great_%28DDG-991%29%2C_broadside_view_in_July_2010.jpg",
    "left": true,
    "frame": [
      0.0248,
      0.986,
      0.793
    ]
  },
  "sh_sachsen": {
    "title": "FGS Hamburg · F 220",
    "author": "U.S. Navy / MCSN Andrew Schneider · 2013",
    "license": "us",
    "source": "https://commons.wikimedia.org/wiki/File%3AGerman_frigate_Hamburg_underway_in_the_Med_2013.jpg",
    "left": true,
    "frame": [
      0.0295,
      0.952,
      0.675
    ]
  },
  "burke": {
    "title": "USS Mustin · DDG 89",
    "author": "U.S. Navy / PH1 Robert McRill · 2005",
    "license": "us",
    "source": "https://commons.wikimedia.org/wiki/File%3AUSS_Mustin_%28DDG-89%29.jpg",
    "left": false
  },
  "type055": {
    "title": "南昌舰 · 101",
    "author": "日本防衛省・統合幕僚監部 · 2021",
    "license": "by",
    "source": "https://commons.wikimedia.org/wiki/File%3APLANS_Nanchang_%28DDG-101%29_20211021.jpg",
    "original": "https://www.mod.go.jp/js/Press/press2021/press_pdf/p20211021_03.pdf",
    "frame": [0.0741,0.909,0.766], "tilt":-2.03,
    "left": true
  },
  "type45": {
    "title": "HMS Defender · D36",
    "author": "Royal Navy / Defence Images · Crown copyright",
    "license": "ogl",
    "source": "https://commons.wikimedia.org/wiki/File%3ARoyal_Navy_Destroyer_HMS_Defender_%28D36%29.jpg",
    "left": false
  },
  "atago": {
    "title": "JS Atago · 177",
    "author": "防衛省・自衛隊ホームページ／海上自衛隊 · 2012",
    "license": "by",
    "source": "https://commons.wikimedia.org/wiki/File%3AJS_Atago%28DDG-177%29.jpg",
    "original": "https://www.mod.go.jp/msdf/equipment/ships/ddg/atago/",
    "left": true
  },
  "fremm": {
    "title": "FS Provence · D652",
    "frame": [0.0918,0.9031,0.711],
    "author": "U.S. Navy / MC1 Leonard Adams · 2019",
    "license": "us",
    "source": "https://commons.wikimedia.org/wiki/File%3AFrench_frigate_Provence_%28D652%29_underway_in_the_Indian_Ocean_on_21_May_2019_%28190521-N-VA840-0064%29.JPG",
    "left": false
  },
  "kirov": {
    "title": "Frunze · Kirov class",
    "author": "U.S. Navy / Mitsuo Shibata · 1986",
    "license": "us",
    "source": "https://commons.wikimedia.org/wiki/File%3AKirov-class_battlecruiser.jpg",
    "left": false
  },
  "iowa": {
    "title": "USS Iowa · BB 61",
    "author": "U.S. Navy · 1944",
    "license": "us",
    "source": "https://commons.wikimedia.org/wiki/File%3AUSS_Iowa_%28BB-61%29%2C_1944.jpg",
    "left": true
  },
  "yamato": {
    "title": "大和 · Yamato",
    "author": "Kure Maritime Museum · 1941",
    "license": "jp",
    "source": "https://commons.wikimedia.org/wiki/File%3AYamato_during_Trial_Service.jpg",
    "left": true
  },
  "bismarck": {
    "title": "Bismarck",
    "author": "Gerd Urbahns / Bundesarchiv, DVM 10 Bild-23-63-41 / CC-BY-SA 3.0 · 1940",
    "license": "sa",
    "source": "https://commons.wikimedia.org/wiki/File%3ABundesarchiv_DVM_10_Bild-23-63-41%2C_Schlachtschiff_%22Bismarck%22.jpg",
    "left": false
  },
  "richelieu": {
    "title": "Richelieu",
    "author": "U.S. Office of War Information / U.S. Navy",
    "license": "us",
    "source": "https://commons.wikimedia.org/wiki/File%3ARichelieu-profile.jpg",
    "left": true
  },
  "kgv": {
    "title": "HMS King George V",
    "author": "IWM A 6155 / Lt. R. G. G. Coote · Royal Navy",
    "license": "uk",
    "source": "https://commons.wikimedia.org/wiki/File%3AThe_Royal_Navy_during_the_Second_World_War_A6155.jpg",
    "left": true
  },
  "sodak": {
    "title": "USS South Dakota · BB 57",
    "author": "U.S. Navy · NHHC 80-G-466248 · 1942",
    "license": "us",
    "source": "https://commons.wikimedia.org/wiki/File%3AUSS_South_Dakota_%28BB-57%29_underway_in_the_Atlantic_Ocean%2C_in_July_1942_%2880-G-466248%29.jpg",
    "left": false
  },
  "vanguard": {
    "title": "HMS Vanguard",
    "author": "Royal Navy / Seaman · 1950",
    "license": "uk",
    "source": "https://commons.wikimedia.org/wiki/File%3AHMS_Vanguard_%281946%29.jpg",
    "left": false
  },
  "littorio": {
    "title": "Vittorio Veneto · Littorio class",
    "author": "Regia Marina · 1943",
    "license": "it",
    "source": "https://commons.wikimedia.org/wiki/File%3AVittorioVeneto.jpg",
    "left": false
  }
};
