"""Small personal research sample. No FinMind credentials or uploaded files."""
import argparse
from pathlib import Path
import time
import numpy as np
import pandas as pd

PILOT = '1101 1216 1301 1303 2002 2303 2308 2317 2330 2412 2454 2881 2882 2891 3008 6505'.split()
# TWSE 0050 split notice, 2025-06-17. Never invent prices during the halt.
HALT = pd.date_range('2025-06-11','2025-06-17')


def convert(history, symbol):
    if history.empty or not {'Open','Close','Adj Close','Volume'} <= set(history):
        raise ValueError(f'{symbol}: empty response or missing OHLCV/adjusted close')
    h = history.copy()
    idx = pd.DatetimeIndex(h.index)
    if idx.tz is not None:
        idx = idx.tz_convert('Asia/Taipei').tz_localize(None)
    h.index = idx.normalize()
    if h.index.has_duplicates or h.index.hasnans:
        raise ValueError(f'{symbol}: duplicate or invalid date')
    h = h.loc[h.Volume > 0].sort_index()
    cols = h[['Open','Close','Adj Close','Volume']]
    if h.empty or not np.isfinite(cols).all().all() or (cols <= 0).any().any():
        raise ValueError(f'{symbol}: invalid traded bar')
    ratio = h['Adj Close']/h.Close
    result = pd.DataFrame({'symbol':symbol, 'open':h.Open*ratio,
                           'close':h['Adj Close'], 'amount':h.Close*h.Volume})
    if symbol == '0050':
        result = result.loc[~result.index.isin(HALT)]
    return result.rename_axis('date').reset_index()


def align(frames):
    benchmark = frames['0050']
    others = pd.concat([v for k,v in frames.items() if k!='0050'],ignore_index=True)
    sessions = pd.DatetimeIndex(others.date.unique()).sort_values()
    gaps = sessions.difference(benchmark.date)
    unknown = gaps.difference(HALT)
    if len(unknown):
        raise ValueError(f'0050 calendar gap: {unknown[:5]}. Check source before retrying.')
    # Zero amount is the engine's non-tradable flag, not a forward-filled quote.
    halt = pd.DataFrame(dict(date=gaps,symbol='0050',open=0.,close=0.,amount=0.))
    return pd.concat([benchmark,halt,others],ignore_index=True).sort_values(['date','symbol'])


def download(end, cache, symbols=PILOT, start='2013-01-01', refresh=False):
    import yfinance as yf
    cache = Path(cache)
    cache.mkdir(parents=True,exist_ok=True)
    begin, stop = pd.Timestamp(start), pd.Timestamp(end)
    if stop<=begin or stop>=pd.Timestamp.now(tz='Asia/Taipei').tz_localize(None).normalize():
        raise ValueError('Use a completed date before today in Taiwan.')
    frames = {}
    for s in ['0050']+list(symbols):
        if not s.isdigit() or len(s)!=4 or s in frames:
            raise ValueError('Expected unique four-digit listed equity codes')
        path = cache/f'{s}-{begin:%Y%m%d}-{stop:%Y%m%d}.csv'
        if path.exists() and not refresh:
            bars = pd.read_csv(path,parse_dates=['date'],dtype={'symbol':str})
        else:
            time.sleep(1)
            h = yf.Ticker(s+'.TW').history(start=str(begin.date()),
                    end=str((stop+pd.Timedelta(days=1)).date()), interval='1d',
                    auto_adjust=False,actions=False,repair=False,timeout=30)
            bars = convert(h,s)
        if (bars.empty or not bars.symbol.eq(s).all() or bars.date.duplicated().any()
                or bars.date.min()>begin+pd.Timedelta(days=20)
                or bars.date.max()<stop-pd.Timedelta(days=20)
                or not bars.date.between(begin,stop).all()):
            raise ValueError(f'{s}: incomplete sample for fixed pilot')
        if not path.exists() or refresh:
            tmp = path.with_suffix('.tmp')
            bars.to_csv(tmp,index=False)
            tmp.replace(path)
        print(s,len(bars),flush=True)
        frames[s] = bars
    return align(frames)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--end',required=True)
    parser.add_argument('--refresh',action='store_true')
    args=parser.parse_args()
    data=download(args.end,'public_cache',refresh=args.refresh)
    data.to_csv('pilot.csv',index=False)
    print('Fixed sample for diagnostics only. Amount is a close × volume proxy.')
