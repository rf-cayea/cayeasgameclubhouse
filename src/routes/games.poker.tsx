import {createFileRoute} from '@tanstack/react-router';
import {PokerTable} from '@/components/PokerTable';
export const Route=createFileRoute('/games/poker')({head:()=>({meta:[{title:'Cayea’s Classic Cards Poker+ — Cayea’s Game Clubhouse'}]}),component:PokerTable});
