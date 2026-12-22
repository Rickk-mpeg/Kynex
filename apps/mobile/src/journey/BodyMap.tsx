import { View, Text } from 'react-native';
import Svg, { Circle, Ellipse, Line } from 'react-native-svg';
import type { Workout } from '../strength/model';
import { Card, Body, useColors, row } from '../ui/kit';

function status(history: Workout[], muscle: string) {
  const hit = history.find(w => w.entries.some(e => e.exercise.muscle.toLowerCase().includes(muscle)));
  if (!hit) return 'Pronto';
  const hours=(Date.now()-(hit.ended ?? hit.started))/3600000;
  return hours < 24 ? 'Recuperando' : hours < 48 ? 'Descansando' : 'Pronto';
}
export function BodyMap({ history }: { history: Workout[] }) {
  const c=useColors();
  const chest=status(history,'peit'), back=status(history,'cost'), legs=status(history,'pern');
  const tone=(s:string)=>s==='Recuperando' ? c.accent : s==='Descansando' ? c.muted : c.line;
  const body=(x:number, backView=false)=><>
    <Circle cx={x} cy="28" r="14" fill={c.soft} stroke={c.muted}/>
    <Line x1={x} y1="42" x2={x} y2="126" stroke={c.muted} strokeWidth="18" strokeLinecap="round"/>
    <Line x1={x-7} y1="60" x2={x-34} y2="112" stroke={c.muted} strokeWidth="10" strokeLinecap="round"/>
    <Line x1={x+7} y1="60" x2={x+34} y2="112" stroke={c.muted} strokeWidth="10" strokeLinecap="round"/>
    <Line x1={x-5} y1="124" x2={x-18} y2="190" stroke={c.muted} strokeWidth="11" strokeLinecap="round"/>
    <Line x1={x+5} y1="124" x2={x+18} y2="190" stroke={c.muted} strokeWidth="11" strokeLinecap="round"/>
    <Ellipse cx={x} cy="70" rx="17" ry="13" fill={tone(backView?back:chest)} opacity=".9"/>
    <Ellipse cx={x-10} cy="145" rx="8" ry="22" fill={tone(legs)} opacity=".9"/>
    <Ellipse cx={x+10} cy="145" rx="8" ry="22" fill={tone(legs)} opacity=".9"/>
  </>;
  return <Card>
    <Body strong>Seu corpo</Body>
    <Body>Estimativa visual pelo histórico recente — não é medição médica de recuperação.</Body>
    <Svg width="100%" height="210" viewBox="0 0 260 210">{body(70)}{body(190,true)}</Svg>
    <View style={[row,{flexWrap:'wrap'}]}>
      {[['Peitoral',chest],['Costas',back],['Pernas',legs]].map(([m,s])=><View key={m} style={{flexDirection:'row',gap:6,alignItems:'center'}}><View style={{width:9,height:9,borderRadius:5,backgroundColor:tone(s)}}/><Text style={{color:c.ink}}>{m}: {s}</Text></View>)}
    </View>
  </Card>;
}
