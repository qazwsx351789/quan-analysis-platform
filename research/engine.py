"""Monthly cross-sectional research. All calendar dates are Taiwan local dates."""
import argparse
from pathlib import Path
import numpy as np
import pandas as pd

FEATURES = ['m21','m63','m126','m252','mom','v20','v60','v120',
            'down','dd','cash','flow','reversal','illiq','beta']
EXTRA = ['size','pe','pb','revenue_yoy','foreign','trust','margin_change']


def panel(prices, universe=300, snapshots=None, smoke=False):
    p = prices.copy()
    p.date = pd.to_datetime(p.date)
    if p.duplicated(['date','symbol']).any() or p.symbol.isna().any():
        raise ValueError('Duplicate or missing symbol/date')
    if p.date.isna().any() or not np.isfinite(p[['open','close','amount']]).all().all():
        raise ValueError('Invalid price data')
    p = p.sort_values('date')
    calendar = sorted(p.date.unique()) if smoke else p.loc[p.symbol=='0050','date']
    dates = pd.DatetimeIndex(calendar)
    if not len(dates) or not p.date.isin(dates).all():
        raise ValueError('Missing 0050 trading calendar')
    months = dates.to_period('M')
    if len(months.unique()) != months[-1].ordinal-months[0].ordinal+1:
        raise ValueError('Calendar month missing')
    ends = dates[:-1][months[:-1]!=months[1:]]
    # A completed month is observable only after the next month starts.
    start = dates[dates.get_indexer(ends)+1]
    timing = pd.DataFrame({'entry':start[:-1], 'exit':start[1:]},index=ends[:-1])
    timing.index.name = 'date'
    def wide(key):
        return p.pivot(index='date',columns='symbol',values=key).reindex(dates)
    c, o, a = map(wide,['close','open','amount'])
    c = c.where((c>0)&(a>0))
    o = o.where((o>0)&(a>0))
    r = c.pct_change(fill_method=None)
    market = r.mean(axis=1) if smoke else r['0050']
    cash = a.rolling(60,min_periods=55).mean()
    fields = {}
    def add(key, value):
        fields[key] = value.loc[timing.index].stack()
    for n in (21,63,126,252):
        add('m'+str(n), c/c.shift(n)-1)
    add('mom',c.shift(21)/c.shift(252)-1)
    for n in (20,60,120):
        add('v'+str(n),r.rolling(n,min_periods=int(.85*n)).std())
    add('down',r.clip(upper=0).rolling(60,50).std())
    add('dd',c/c.rolling(120,100).max()-1)
    add('cash',cash)
    add('flow',a.rolling(20,17).mean()/cash)
    add('reversal',1-c/c.shift(5))
    add('illiq',(r.abs()/a.where(a>0)).rolling(60,50).mean())
    add('beta',r.rolling(120,100).cov(market).div(market.rolling(120,100).var(),axis=0))
    x = pd.DataFrame(fields).replace([np.inf,-np.inf],np.nan).dropna().reset_index()
    x = x[x.symbol!='0050'].sort_values(['date','cash','symbol'],ascending=[True,False,True])
    x = x.groupby('date').head(universe).copy()
    features = FEATURES.copy()
    if snapshots is not None:
        s = snapshots.copy()
        s['available'] = pd.to_datetime(s.available)
        cols = [k for k in EXTRA if k in s]
        if not cols or s.duplicated(['available','symbol']).any():
            raise ValueError('Invalid point-in-time snapshots')
        x = pd.merge_asof(x,s[['symbol','available']+cols].sort_values('available'),
                          by='symbol',left_on='date',right_on='available')
        features += cols
    # Do not drop a stock because its next open or eventual exit is unavailable.
    expected = timing.index[timing.index>=x.date.min()]
    if x.empty or not expected.isin(x.date).all():
        raise ValueError('Missing eligible monthly cross-section')
    x = x.join(timing,on='date')
    def lookup(frame, time):
        return frame.to_numpy()[dates.get_indexer(x[time]), frame.columns.get_indexer(x.symbol)]
    x['ret'] = lookup(o,'exit')/lookup(o,'entry')-1
    if x.ret.isna().any():
        bad=x.loc[x.ret.isna(),['symbol','entry','exit']].head()
        raise ValueError(f'Unresolved suspension/delisting or missing open: {bad}')
    x['target'] = x.groupby('date').ret.rank(pct=True)
    for k in features:
        x[k] = x.groupby('date')[k].rank(pct=True).fillna(.5)
    x['benchmark'] = np.nan if smoke else x.date.map(pd.Series(
        o.loc[start[1:],'0050'].to_numpy()/o.loc[start[:-1],'0050'].to_numpy()-1,index=timing.index))
    if not smoke and x.benchmark.isna().any():
        raise ValueError('Missing benchmark open')
    return x, features


def predict(x, features, first=2019, ridge_only=False, train_from=2015):
    data = x[x.date.dt.year>=train_from].copy()
    if data.empty or data.entry.min()>pd.Timestamp(first,1,31):
        raise ValueError('Requested first year missing')
    parts=[]
    for year, test in data[data.entry.dt.year>=first].groupby(data.entry.dt.year):
        cutoff = test.date.min()
        train=data[(data.date.dt.to_period('M') < cutoff.to_period('M')-1) & (data.exit < cutoff)]
        if train.date.nunique()<24:
            raise ValueError('Need at least 24 complete training months before '+str(year))
        a=train[features].to_numpy()-.5
        b=test[features].to_numpy()-.5
        y=train.target.to_numpy()
        test=test.copy()
        test['Ridge']=b@np.linalg.solve(a.T@a+np.eye(a.shape[1]),a.T@(y-y.mean()))
        if not ridge_only:
            from lightgbm import LGBMRegressor
            model=LGBMRegressor(n_estimators=100,learning_rate=.04,num_leaves=15,
                                random_state=42,n_jobs=2,verbosity=-1)
            model.fit(train[features],y)
            test['LightGBM']=model.predict(test[features])
        test['train_end']=train.exit.max()
        parts.append(test)
    if not parts:
        raise ValueError('No test months')
    return pd.concat(parts)


def trade(prev, target, returns, fee=.001425, tax=.003, slip=.001):
    change=target.subtract(prev,fill_value=0)
    buy=change.clip(lower=0).sum()
    sell=-change.clip(upper=0).sum()
    cost=(buy+sell)*(fee+slip)+sell*tax
    gross=target.dot(returns.loc[target.index])
    drift=target*(1+returns.loc[target.index])/(1+gross)
    return drift,gross,(1-cost)*(1+gross)-1,max(buy,sell),cost


def simulate(data,k=20,slip=.001):
    rows=[]
    previous={}
    data=data.sort_values(['date','symbol'])
    for date,g in data.groupby('date'):
        if len(g)<=k or k<1:
            raise ValueError(f'Need more than {k} eligible stocks at {date}')
        g=g.set_index('symbol')
        models=['Equal','mom','Ridge']+(['LightGBM'] if 'LightGBM' in g else [])
        if g.benchmark.notna().all():
            models.append('0050')
        for key in models:
            ic=np.nan
            if key=='0050':
                returns=pd.Series({'0050':g.benchmark.iloc[0]})
                names=returns.index
            else:
                returns=g.ret
                names=g.index if key=='Equal' else g[key].nlargest(k).index
                if key!='Equal' and g[key].nunique()>1:
                    ic=g[key].rank().corr(g.ret.rank())
            weights=pd.Series(1/len(names),index=names)
            old=previous.get(key,pd.Series(dtype=float))
            previous[key],gross,net,turn,cost=trade(old,weights,returns,slip=slip)
            rows.append(dict(model=key,signal=date,entry=g.entry.iloc[0],exit=g.exit.iloc[0],
                             gross=gross,net=net,turnover=turn,cost=cost,RankIC=ic,
                             holdings='|'.join(names)))
    return pd.DataFrame(rows)


def metrics(g):
    r=g.net
    curve=(1+r).cumprod()
    return pd.Series(dict(CAGR=curve.iloc[-1]**(12/len(r))-1,vol=r.std()*np.sqrt(12),
        Sharpe=r.mean()/r.std()*np.sqrt(12) if r.std()>0 else np.nan,
        MDD=(curve/curve.cummax().clip(lower=1)-1).min(),turnover=g.turnover.mean(),
        RankIC=g.RankIC.mean(),gross=(1+g.gross).prod()-1,net=curve.iloc[-1]-1,months=len(g)))


def report(m,out):
    out.mkdir(parents=True,exist_ok=True)
    m.to_csv(out/'monthly.csv',index=False)
    stats=pd.DataFrame({key:metrics(g) for key,g in m.groupby('model')}).T
    stats.to_csv(out/'summary.csv')
    yearly=m.assign(year=m.entry.dt.year).groupby(['year','model'])[['gross','net']].agg(lambda s:(1+s).prod()-1)
    yearly.to_csv(out/'yearly.csv')
    curves=(1+m.pivot(index='exit',columns='model',values='net')).cumprod()
    curves.to_csv(out/'wealth.csv')
    print(stats.round(4).to_string())


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('prices')
    parser.add_argument('--snapshots')
    parser.add_argument('--ridge-only',action='store_true')
    parser.add_argument('--raw-smoke',action='store_true')
    parser.add_argument('--universe',type=int,default=300)
    parser.add_argument('--top',type=int,default=20)
    parser.add_argument('--first',type=int,default=2019)
    parser.add_argument('--out',default='results')
    args=parser.parse_args()
    def read(path):
        return pd.read_csv(path,dtype={'symbol':str})
    x,f=panel(read(args.prices),args.universe,read(args.snapshots) if args.snapshots else None,args.raw_smoke)
    if args.raw_smoke:
        print('SMOKE ONLY: unadjusted small sample, no 0050')
    if not args.raw_smoke and x.loc[x.date.dt.year>=2015].groupby('date').size().min()<args.universe:
        raise ValueError('Incomplete training or testing universe. Check coverage.')
    pred=predict(x,f,args.first,args.ridge_only)
    dest=Path(args.out+('_smoke' if args.raw_smoke else ''))
    dest.mkdir(exist_ok=True,parents=True)
    pred.to_csv(dest/'predictions.csv',index=False)
    report(simulate(pred,args.top),dest)
