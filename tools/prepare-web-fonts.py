"""Lossless web-font compression; only the fixed masthead has a glyph subset."""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset

root = Path(__file__).resolve().parents[1]
for source in ['FrederickatheGreat-Regular.ttf', 'PermanentMarker-Regular.ttf', 'URWClassico-Regular.otf', 'Fraunces-Roman.ttf']:
    path = root / 'fonts' / source
    font = TTFont(path)
    if source.startswith('Fredericka'):
        options = subset.Options()
        options.layout_features = ['*']
        subsetter = subset.Subsetter(options)
        subsetter.populate(text='GAO Kexin ')
        subsetter.subset(font)
    font.flavor = 'woff2'
    destination = path.with_suffix('.woff2')
    font.save(destination)
    print(f'{source}: {path.stat().st_size} -> {destination.stat().st_size} bytes')
