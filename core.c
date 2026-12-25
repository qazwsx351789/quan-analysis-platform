#include "core.h"
#include <math.h>
#include <stdlib.h>

typedef struct { int count; double sum, value; } E;
static double smooth(E *e,double x,int n,double alpha) {
    if(!isfinite(x)) return NAN;
    if(e->count<n) {
        e->sum+=x;
        if(++e->count<n) return NAN;
        return e->value=e->sum/n;
    }
    return e->value+=alpha*(x-e->value);
}
static double avg(double *a,int i,int n) {
    if(i<n-1)return NAN;
    double z=0;
    for(int j=i-n+1;j<=i;j++)z+=a[j];
    return z/n;
}
static int extreme(double *a,int i,int n,int top) {
    int j=i-n+1,k=j;
    for(;j<=i;j++){
        if(isnan(a[j]))return -1;
        if(top?a[j]>=a[k]:a[j]<=a[k])k=j;
    }
    return k;
}
static double bound(double *a,int i,int n,int top) {
    if(i<n-1)return NAN;
    int k=extreme(a,i,n,top);
    return k<0?NAN:a[k];
}
#define HI(i,n) bound(h,i,n,1)
#define LO(i,n) bound(lo,i,n,0)
#define TRADE(buy,sell) state=state?!(sell):(buy)
#define POS(x) ((x)>0?(x):0)
// Header: strategy index, n,m,l,k,a,b; then close/high/low/volume.
int ql_run(const double *p,int size,char *out) {
    if(!p||!out||size<11||size>80007||(size-7)%4)return 0;
    for(int j=0;j<size;j++)if(!isfinite(p[j]))return 0;
    for(int j=0;j<4;j++)if(p[j]<0||p[j]>250||(int)p[j]!=p[j])return 0;
    int id=p[0],n=p[1],m=p[2],l=p[3],len=(size-7)/4;
    // Cycle frames: consensus, autocorrelation, analytic phase, low-state probability.
    if(id==31){
        for(int i=0;i<len;i++){
            int j=7+4*i;
            double close=p[j],fast=p[j+1],slow=p[j+2],prior=p[j+3];
            out[i]=close>slow&&fast>slow&&slow>prior?'U':
                   close<slow&&fast<slow&&slow<prior?'D':'R';
        }
        return len;
    }
    if(id==30){
        if(p[4]<0||p[4]>1||p[5]<=0||p[5]>1)return 0;
        int held=0;
        for(int i=0;i<len;i++){
            int t=7+4*i;
            double score=p[t],rho=p[t+1],phase=p[t+2],risk=p[t+3];
            if(risk>=p[5]||fabs(phase)>3.142)held=0;
            else if(held){if(phase>=0||rho<0||score<.30)held=0;}
            else if(score>=.50&&rho>=p[4]&&phase<0)held=1;
            out[i]=held?'1':'0';
        }
        return len;
    }
    if(id>=30||n<1||m<1||l<1)return 0;
    double k=p[4],a=p[5],upper=p[6],ob=0,fu=NAN,fl=NAN;
    double *c=calloc(9*len,sizeof(double));
    if(!c)return 0;
    double *h=c+len,*lo=h+len,*v=lo+len,*tp=v+len,*obv=tp+len,*raw=obv+len,*K=raw+len,*rsi=K+len;
    E fast={0},slowE={0},range={0},gain={0},loss={0},mac={0},up={0},down={0},dx={0};
    int state=0,stUp=1;
    for(int i=0;i<len;i++){
        int t=7+4*i;
        double x=c[i]=p[t];h[i]=p[t+1];lo[i]=p[t+2];v[i]=p[t+3];
        tp[i]=(h[i]+lo[i]+x)/3;
        double sm=avg(c,i,n),slow=avg(c,i,m),lng=avg(c,i,l);
        double en=smooth(&fast,x,n,2.0/(n+1)),em=smooth(&slowE,x,m,2.0/(m+1));
        double tr=h[i]-lo[i],delta=i?x-c[i-1]:0;
        if(i)tr=fmax(tr,fmax(fabs(h[i]-c[i-1]),fabs(lo[i]-c[i-1])));
        double atr=smooth(&range,tr,n,1.0/n);
        double g=smooth(&gain,i?POS(delta):NAN,n,1.0/n),ls=smooth(&loss,i?POS(-delta):NAN,n,1.0/n);
        rsi[i]=ls==0?(g==0?50:100):100-100/(1+g/ls);
        double high=HI(i,n),low=LO(i,n);
        raw[i]=high==low?50:100*(x-low)/(high-low);
        K[i]=avg(raw,i,3);
        obv[i]=ob+=(delta>0?1:delta<0?-1:0)*v[i];
        double sd=NAN;
        if((id==9||id==10||id==27)&&i>=n-1){
            double sum=0;
            for(int j=i-n+1;j<=i;j++){double d=c[j]-sm;sum+=d*d;}
            sd=sqrt(sum/n);
        }
        switch(id){
        case 0:state=sm>slow;break;
        case 1:state=en>em;break;
        case 2:state=sm>slow&&slow>lng;break;
        case 3:state=en-em>smooth(&mac,en-em,l,2.0/(l+1));break;
        case 4:TRADE(rsi[i]<a,rsi[i]>upper);break;
        case 5:TRADE(x>slow&&rsi[i]<a,x>lng||x<slow);break;
        case 6:state=K[i]>avg(K,i,3)&&K[i]<a;break;
        case 7:TRADE(raw[i]<20,raw[i]>80);break;
        case 8:{
            if(i<n-1)break;
            double mu=avg(tp,i,n),dev=0;
            for(int j=i-n+1;j<=i;j++)dev+=fabs(tp[j]-mu);
            double z=(tp[i]-mu)/(.015*(dev/n));
            TRADE(z>a,z<0);break;
        }
        case 9:TRADE(x<sm-k*sd,x>=sm);break;
        case 10:TRADE(x>sm+k*sd,x<sm);break;
        case 11:TRADE(x>HI(i-1,n),x<LO(i-1,n));break;
        case 12:TRADE(x>HI(i-1,n),x<LO(i-1,m));break;
        case 13:state=i>=n&&x>c[i-n];break;
        case 14:if(i>=n){TRADE(x/c[i-n]-1>a/100,x<c[i-n]);}break;
        case 15:{
            if(!i)break;
            double u=h[i]-h[i-1],d=lo[i-1]-lo[i];
            double plus=smooth(&up,u>d?POS(u):0,n,1.0/n),minus=smooth(&down,d>u?POS(d):0,n,1.0/n);
            double adx=smooth(&dx,plus+minus==0?0:100*fabs(plus-minus)/(plus+minus),n,1.0/n);
            state=adx>a&&plus>minus;break;
        }
        case 16:if(i>=n){
            int u=extreme(h,i,n+1,1),d=extreme(lo,i,n+1,0);
            state=u>d&&100.0*(u-i+n)/n>a;
        }break;
        case 17:{
            double A=(HI(i-m,n)+LO(i-m,n)+HI(i-m,m)+LO(i-m,m))/4,B=(HI(i-m,l)+LO(i-m,l))/2;
            state=(high+low)/2>(HI(i,m)+LO(i,m))/2&&x>A&&x>B;break;
        }
        case 18:TRADE(x>en+k*atr,x<en);break;
        case 19:TRADE(x>HI(i-1,n),x<high-k*atr);break;
        case 20:{
            if(!isfinite(atr))break;
            double u=(h[i]+lo[i])/2+k*atr,d=(h[i]+lo[i])/2-k*atr,pu=fu,pl=fl;
            if(!isfinite(fu)||u<fu||c[i-1]>fu)fu=u;
            if(!isfinite(fl)||d>fl||c[i-1]<fl)fl=d;
            if(stUp&&x<pl)stUp=0;else if(!stUp&&x>pu)stUp=1;
            state=stUp;break;
        }
        case 21:state=obv[i]>avg(obv,i,n)&&x>sm;break;
        case 22:{
            if(i<n)break;
            double pos=0,neg=0;
            for(int j=i-n+1;j<=i;j++){
                if(tp[j]>tp[j-1])pos+=tp[j]*v[j];
                if(tp[j]<tp[j-1])neg+=tp[j]*v[j];
            }
            double mf=pos+neg==0?50:100*pos/(pos+neg);
            TRADE(mf<20,mf>80);break;
        }
        case 23:case 24:{
            if(i<n-1)break;
            double vol=0,flow=0;
            for(int j=i-n+1;j<=i;j++){
                vol+=v[j];
                flow+=(id==24?c[j]:h[j]==lo[j]?0:(2*c[j]-h[j]-lo[j])/(h[j]-lo[j]))*v[j];
            }
            state=vol>0&&(id==24?x>flow/vol:flow/vol>a);break;
        }
        case 25:TRADE(x>HI(i-1,n)&&v[i]>k*avg(v,i-1,n),x<sm);break;
        case 26:TRADE(x>sm*(1+a/100),x<sm*(1-a/100));break;
        case 27:TRADE((x-sm)/sd < -k,x>=sm);break;
        case 28:state=i>=n&&i>=m&&x>c[i-n]&&x>c[i-m];break;
        case 29:{
            double rh=bound(rsi,i,n,1),rl=bound(rsi,i,n,0),sr=rh==rl?50:100*(rsi[i]-rl)/(rh-rl);
            TRADE(sr<20,sr>80);break;
        }
        }
        out[i]=state?'1':'0';
    }
    free(c);
    return len;
}
