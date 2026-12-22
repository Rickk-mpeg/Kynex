import { useMemo } from 'react';
import { Pressable, View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { CalendarDays, Dumbbell, Flame, UserRound } from 'lucide-react-native';
import { Body, Button, Card, Screen, Title, Wordmark, row, useColors } from '../../src/ui/kit';
import { trainingDatabase, useSession } from '../../src/features/session';
import { repository } from '../../src/strength/model';
import { journeyRepository, derivedXp, levelFor, streak, dayKey } from '../../src/journey/model';
import { BodyMap } from '../../src/journey/BodyMap';

export default function Home(){
 const {account}=useSession(); const router=useRouter(); const c=useColors(); const now=new Date();
 const data=useMemo(()=>{if(!account)return null;const db=trainingDatabase();const strength=repository(db,account.id).read();const journey=journeyRepository(db,account.id);const events=journey.events();const xp=derivedXp(strength.history,journey.xp());return {strength,events,xp,level:levelFor(xp.total),streak:streak(strength.history,events)};},[account]);
 if(!account||!data)return null; const today=data.events.find(e=>e.date===dayKey(now)&&e.kind==='workout');
 return <Screen tab><View style={[row,{justifyContent:'space-between'}]}><Wordmark/><Pressable accessibilityLabel="Meu perfil" onPress={()=>router.push('/perfil')} style={{backgroundColor:c.soft,padding:13,borderRadius:24}}><UserRound color={c.accent}/></Pressable></View>
 <View style={{gap:6}}><Text style={{color:c.accent,fontWeight:'600'}}>{now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})}</Text><Title>{now.getHours()<12?'Bom dia':now.getHours()<18?'Boa tarde':'Boa noite'}, {account.profile?.display_name}!</Title></View>
 <View style={row}><Card style={{flex:1}}><Flame color="#F97316"/><Body strong>{data.streak} dias</Body><Body>Ofensiva</Body></Card><Card style={{flex:2}}><Body strong>Nível {data.level.level} · {data.level.title}</Body><Body>{data.level.current}/{data.level.need} XP</Body><View style={{height:8,borderRadius:4,backgroundColor:c.soft}}><View style={{height:8,borderRadius:4,backgroundColor:c.accent,width:(Math.min(1,data.level.current/data.level.need)*100)+'%'}}/></View></Card></View>
 <Card><Body strong>{today?'Treino de hoje':'Hoje'}</Body><Text style={{color:c.ink,fontSize:22,fontWeight:'800'}}>{today?.title??'Sem treino planejado'}</Text>{today?<Button label="Abrir Atividades" onPress={()=>router.push('/atividades')}/>:<Button quiet label="Planejar na Agenda" onPress={()=>router.push('/agenda')}/>}</Card>
 <BodyMap history={data.strength.history}/>
 <Pressable onPress={()=>router.push('/agenda')}><Card><CalendarDays color={c.accent}/><Body strong>Esta semana</Body><Body>Planeje treino, descanso e dias protegidos.</Body></Card></Pressable>
 <Pressable onPress={()=>router.push('/atividades')}><Card><Dumbbell color={c.accent}/><Body strong>Evolução</Body><Body>{data.strength.history.length} treinos concluídos · {data.xp.total} XP</Body></Card></Pressable>
 </Screen>;
}
