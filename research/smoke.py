"""Read-only diagnostic against the eight-symbol QuantLab Mac cache."""
import json
import sqlite3
from pathlib import Path
import pandas as pd

if __name__ == '__main__':
    db=Path.home()/'Library/Application Support/QuantLab/market.sqlite'
    frames=[]
    with sqlite3.connect(db.as_uri()+'?mode=ro',uri=True) as conn:
        for symbol,payload in conn.execute('SELECT symbol,payload FROM market'):
            frame=pd.DataFrame(json.loads(payload)['Price']['rows'])
            frame['symbol']=symbol
            frame['amount']=frame.close*frame.volume
            frames.append(frame)
    pd.concat(frames).to_csv('raw.csv',index=False)
