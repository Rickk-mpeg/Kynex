import { useMemo, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Body, Button, Card, Field, Screen, Title, row, useColors } from '../../src/ui/kit';
import { trainingDatabase, useSession } from '../../src/features/session';
import { journeyRepository, dayKey, type JourneyEvent } from '../../src/journey/model';

export default function Agenda(){
 const {account}=useSession(); return account?<Calendar owner={account.id}/>:null;
}
function Calendar({owner}:{owner:string}){
 const repo=useMemo(()=>journeyRepository(trainingDatabase(),owner),[owner]);
 const [events,setEvents]=useState(repo.events); const [cursor,setCursor]=useState(new Date());
 const [title,setTitle]=useState('Treino'); const c=useColors();
 const year=cursor.getFullYear(),month=cursor.getMonth(),first=new Date(year,month,1),days=new Date(year,month+1,0).getDate();
 const cells=[...Array(first.getDay()).fill(null),...Array.from({length:days},(_,i)=>i+1)];
 const selected=dayKey(cursor); const today=dayKey(new Date());
 const add=(kind:JourneyEvent['kind'])=>{const e={id:randomUUID(),date:selected,title:kind==='rest'?'Descanso':kind==='protected'?'Dia protegido':title.trim()||'Treino',kind} as JourneyEvent;repo.saveEvent(e);setEvents(repo.events());};
 return <Screen tab><Title>Agenda</Title>
  <View style={[row,{justifyContent:'space-between'}]}><Button quiet label="‹" onPress={()=>setCursor(new Date(year,month-1,1))}/><Body strong>{cursor.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</Body><Button quiet label="›" onPress={()=>setCursor(new Date(year,month+1,1))}/></View>
  <View style={{flexDirection:'row',flexWrap:'wrap'}}>{['D','S','T','Q','Q','S','S'].map((x,i)=><Text key={i} style={{width:'14.28%',textAlign:'center',color:c.muted,fontWeight:'700'}}>{x}</Text>)}{cells.map((d,i)=>d===null?<View key={'x'+i} style={{width:'14.28%',height:48}}/>:<Pressable key={d} onPress={()=>setCursor(new Date(year,month,d))} style={{width:'14.28%',height:48,alignItems:'center',justifyContent:'center'}}><View style={{width:38,height:38,borderRadius:19,alignItems:'center',justifyContent:'center',backgroundColor:dayKey(new Date(year,month,d))===selected?c.accent:'transparent',borderWidth:dayKey(new Date(year,month,d))===today?1:0,borderColor:c.accent}}><Text style={{color:dayKey(new Date(year,month,d))===selected?'white':c.ink}}>{d}</Text></View></Pressable>)}</View>
  <Card><Body strong>{cursor.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})}</Body>
   {events.filter(e=>e.date===selected).map(e=><Pressable key={e.id} onLongPress={()=>Alert.alert('Remover evento?',e.title,[{text:'Cancelar'},{text:'Remover',style:'destructive',onPress:()=>{repo.deleteEvent(e.id);setEvents(repo.events());}}])}><Body>{e.kind==='workout'?'🏋️':e.kind==='rest'?'🛌':'🛡️'} {e.title}</Body></Pressable>)}
   <Field label="Nome do treino" value={title} onChangeText={setTitle}/><Button label="Planejar treino" onPress={()=>add('workout')}/><View style={row}><Pressable onPress={()=>add('rest')}><Body strong>+ Descanso</Body></Pressable><Pressable onPress={()=>add('protected')}><Body strong>+ Proteger dia</Body></Pressable></View>
  </Card>
  <Body>Segure um evento para removê-lo. Descanso planejado e dias protegidos não quebram a ofensiva.</Body>
 </Screen>;
}
