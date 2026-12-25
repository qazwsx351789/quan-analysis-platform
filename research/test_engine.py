import tempfile
import unittest
from unittest.mock import patch
import numpy as np
import pandas as pd
import engine as e
import collect


def demo(n=10):
    dates=pd.bdate_range('2013-01-01','2021-04-05')
    rng=np.random.default_rng(7)
    frames=[]
    for j in range(n+1):
        c=30*np.exp(rng.normal(.0002,.015,len(dates)).cumsum())
        frames.append(pd.DataFrame(dict(date=dates,symbol=str(2000+j) if j else '0050',
              open=c*rng.uniform(.99,1.01,len(c)),close=c,amount=rng.uniform(1e6,1e8,len(c)))))
    return pd.concat(frames,ignore_index=True)


class Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p=demo()
        cls.x,cls.f=e.panel(cls.p,8)
        cls.y=e.predict(cls.x,cls.f,ridge_only=True)

    def test_future(self):
        p=self.p.copy()
        cut=self.y.date.min()
        p.loc[(p.date>cut)&(p.symbol=='2001'),['open','close','amount']]*=4
        x,f=e.panel(p,8)
        pred=e.predict(x,f,ridge_only=True)
        cols=['symbol','Ridge']+f
        pd.testing.assert_frame_equal(self.y.loc[self.y.date==cut,cols],pred.loc[pred.date==cut,cols])

    def test_timing(self):
        self.assertTrue((self.y.train_end<self.y.date).all())
        self.assertTrue((self.y.date<self.y.entry).all())
        self.assertTrue((self.y.entry<self.y.exit).all())
        self.assertEqual(self.y.entry.min(),pd.Timestamp('2019-01-01'))
        self.assertEqual(self.y.groupby('date').size().min(),8)

    def test_snapshots(self):
        snapshots=pd.DataFrame({'symbol':['2001'],'available':['2019-02-01'],'pe':[10]})
        x,_=e.panel(self.p,10,snapshots)
        self.assertTrue((x[x.date<'2019-02-01'].pe==.5).all())
        self.assertTrue((x[(x.date>'2019-02-01')&(x.symbol=='2001')].pe==1).all())

    def test_no_silent_drop(self):
        p=self.p.copy()
        row=self.y.iloc[0]
        p.loc[(p.date==row.exit)&(p.symbol==row.symbol),'open']=0
        with self.assertRaisesRegex(ValueError,'Unresolved'):
            e.panel(p,8)

    def test_drift(self):
        w=pd.Series({'a':.5,'b':.5})
        d,_,_,_,cost=e.trade(pd.Series(dtype=float),w,pd.Series({'a':1,'b':0}))
        self.assertAlmostEqual(cost,.002425)
        self.assertAlmostEqual(d.a,2/3)
        _,_,_,turn,cost=e.trade(d,w,w*0)
        self.assertAlmostEqual(turn,1/6)
        self.assertAlmostEqual(cost,.00785/6)

    def test_benchmark(self):
        m=e.simulate(self.y,3)
        b=m[m.model=='0050']
        self.assertEqual(b.turnover.sum(),1)
        self.assertAlmostEqual(b.cost.sum(),.002425)
        self.assertTrue((m.net<=m.gross+1e-12).all())

    def test_cache(self):
        with tempfile.TemporaryDirectory() as folder, patch('collect.bars') as mock:
            mock.return_value=self.p.head(2)
            for i in range(2):
                collect.build([], '2013','2014',folder+'/db',folder+'/out.csv')
            self.assertEqual(mock.call_count,1)

    def test_price_mapping(self):
        raw=pd.DataFrame(dict(open=[9,0],close=[9,0],Trading_money=[99,2],Trading_Volume=[11,1]))
        adj=pd.DataFrame(dict(open=[3,3],close=[3,3]))
        with patch('collect.fetch',side_effect=[raw,adj]):
            x=collect.bars('2001','2013','2014')
            self.assertEqual(list(x.amount),[99,0])
            self.assertEqual(list(x.close),[3,3])

    def test_bad_dates(self):
        with self.assertRaises(ValueError):
            e.panel(pd.concat([self.p,self.p.iloc[:1]]))

    def test_lightgbm(self):
        try:
            import lightgbm
        except ImportError:
            self.skipTest('LightGBM not installed')
        y=e.predict(self.x,self.f)
        self.assertTrue(np.isfinite(y.LightGBM).all())
        self.assertIn('LightGBM',set(e.simulate(y,3).model))


if __name__=='__main__':
    unittest.main()
