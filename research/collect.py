"""FinMind daily bars. Re-fetch full range to avoid splicing adjustment vintages."""
import argparse
import json
import os
from pathlib import Path
import sqlite3
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import pandas as pd


def fetch(dataset, symbol, start, end):
    params=urlencode(dict(dataset=dataset,data_id=symbol,start_date=start,end_date=end))
    req=Request('https://api.finmindtrade.com/api/v4/data?'+params,
                headers={'Authorization':'Bearer '+os.environ['FINMIND_TOKEN']})
    with urlopen(req,timeout=90) as response:
        result=json.load(response)
    if result.get('status')!=200 or not result.get('data'):
        raise ValueError(f'{symbol} {dataset}: check dates, plan and quota')
    frame=pd.DataFrame(result['data'])
    if not frame.stock_id.astype(str).eq(symbol).all() or frame.date.duplicated().any():
        raise ValueError('Unexpected symbol or duplicate bar')
    return frame.set_index('date')


def bars(symbol,start,end):
    raw=fetch('TaiwanStockPrice',symbol,start,end)
    adj=fetch('TaiwanStockPriceAdj',symbol,start,end)
    if not raw.index.sort_values().equals(adj.index.sort_values()):
        raise ValueError('Mismatched price coverage: '+symbol)
    df=adj[['open','close']].copy()
    df['amount']=raw.Trading_money
    df['symbol']=symbol
    df.loc[(raw.open<=0)|(raw.close<=0)|(raw.Trading_Volume<=0),'amount']=0
    return df.reset_index()


def build(symbols,start,end,db,output,refresh=False):
    ids=sorted(set(symbols)|{'0050'})
    if any(not i.isdigit() or len(i)!=4 for i in ids):
        raise ValueError('Expected four-digit TW tickers, one per line')
    with sqlite3.connect(db) as conn:
        conn.execute('CREATE TABLE IF NOT EXISTS cache (symbol TEXT, start TEXT, end TEXT, payload TEXT, PRIMARY KEY(symbol,start,end))')
        frames=[]
        for symbol in ids:
            key=(symbol,start,end)
            row=conn.execute('SELECT payload FROM cache WHERE symbol=? AND start=? AND end=?',key).fetchone()
            if refresh or row is None:
                df=bars(*key)
                conn.execute('INSERT OR REPLACE INTO cache VALUES (?,?,?,?)',(*key,df.to_json(orient='records',double_precision=15)))
                conn.commit()
            else:
                df=pd.DataFrame(json.loads(row[0]))
            frames.append(df)
    pd.concat(frames).to_csv(output,index=False)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('symbols',type=Path)
    parser.add_argument('--start',default='2013-01-01')
    parser.add_argument('--end',required=True)
    parser.add_argument('--refresh',action='store_true')
    args=parser.parse_args()
    build(args.symbols.read_text().split(),args.start,args.end,'market.sqlite','prices.csv',args.refresh)
