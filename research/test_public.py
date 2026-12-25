import sys
import tempfile
import unittest
from unittest.mock import patch, MagicMock
import pandas as pd
import public_prices as p
import engine
from test_engine import demo


def fixture():
    h=pd.DataFrame({'Open':[100,53],'Close':[104,54],'Adj Close':[52,54],
                    'Volume':[8,9]},index=pd.to_datetime(['2020-01-02','2020-01-03']))
    return h.tz_localize('Asia/Taipei')


class PublicTests(unittest.TestCase):
    def test_adjust(self):
        r=p.convert(fixture(),'2330')
        self.assertEqual(r.open.tolist(),[50.,53.])
        self.assertEqual(r.close.tolist(),[52,54])
        self.assertEqual(r.amount.tolist(),[832,486])
        self.assertEqual(r.date.iloc[0],pd.Timestamp('2020-01-02'))

    def test_no_silent_fallback(self):
        with self.assertRaises(ValueError):
            p.convert(fixture().drop(columns=['Adj Close']),'2330')

    def test_halt(self):
        b=p.convert(fixture(),'0050')
        s=p.convert(fixture(),'2330')
        s.loc[1,'date']=pd.Timestamp('2025-06-12')
        a=p.align({'0050':b,'2330':s})
        day=a[a.date.eq('2025-06-12')].set_index('symbol')
        self.assertEqual(day.loc['0050','amount'],0)
        self.assertGreater(day.loc['2330','amount'],0)
        s.loc[1,'date']=pd.Timestamp('2025-06-18')
        with self.assertRaises(ValueError):
            p.align({'0050':b,'2330':s})

    def test_download(self):
        fake=MagicMock()
        fake.Ticker.return_value.history.return_value=fixture()
        with patch.dict(sys.modules,{'yfinance':fake}), patch('public_prices.time.sleep'), tempfile.TemporaryDirectory() as d:
            for _ in range(2):
                data=p.download('2020-01-03',d,['2330'],'2020-01-02')
                self.assertEqual(set(data.symbol),{'0050','2330'})
            self.assertEqual(fake.Ticker.call_count,2)
            self.assertEqual(fake.Ticker.return_value.history.call_args.kwargs['end'],'2020-01-04')

    def test_pipeline(self):
        frames={}
        for code,rows in demo(16).groupby('symbol'):
            h=rows.set_index('date').rename(columns={'open':'Open','close':'Close'})
            h['Adj Close']=h.Close
            h['Volume']=h.amount/h.Close
            frames[code]=p.convert(h,code)
        x,f=engine.panel(p.align(frames),10)
        pred=engine.predict(x,f,ridge_only=True)
        self.assertEqual(len(engine.simulate(pred,3)),27*4)
