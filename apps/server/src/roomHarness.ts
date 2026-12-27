import { EventEmitter } from "node:events";
import { type AuthContext, type Client, type ClientPrivate, connectClientToRoom, getMessageBytes, matchMaker, Protocol } from "@colyseus/core";
import { WebSocketClient } from "@colyseus/ws-transport";
import type { RoomView } from "@kwadrans/games";

// Tylko dla testów: prawdziwy cykl życia Colyseusa, podmienione jest samo gniazdo WebSocket.
const OPEN = 1;
const CLOSED = 3;

class Socket extends EventEmitter {
  readyState = OPEN;
  closedWith: number | undefined;
  send(_data: Uint8Array, _options?: unknown, done?: (error?: Error) => void) {
    done?.();
  }
  /** Jak w `ws`: zdarzenie `close` przychodzi później, nie w trakcie wywołania. */
  close(code?: number) {
    setTimeout(() => this.drop(code), 0);
  }
  drop(code = 1006) {
    if (this.readyState === CLOSED) return;
    this.readyState = CLOSED;
    this.closedWith = code;
    this.emit("close", code);
  }
}

export interface TestSeat {
  roomId: string;
  sessionId: string;
  socket: Socket;
  client: Client & ClientPrivate;
  views: RoomView[];
}

export const fromIp = (ip: string) => ({ ip, headers: new Headers() }) as unknown as AuthContext;
const home = fromIp("10.0.0.1");

async function connect(roomId: string, sessionId: string, context: AuthContext, reconnectionToken?: string): Promise<TestSeat> {
  const socket = new Socket();
  const client = new WebSocketClient(sessionId, socket as never) as unknown as Client & ClientPrivate;
  const views: RoomView[] = [];
  const send = client.send.bind(client);
  client.send = ((type: string, message: unknown) => {
    if (type === "room") views.push(structuredClone(message) as RoomView);
    send(type, message);
  }) as never;
  await connectClientToRoom(matchMaker.getLocalRoomById(roomId), client, context, { reconnectionToken });
  socket.emit("message", Buffer.from([Protocol.JOIN_ROOM]));
  return { roomId, sessionId, socket, client, views };
}

export async function createRoom(options: Record<string, unknown>, context = home): Promise<TestSeat> {
  const { roomId, sessionId } = await matchMaker.create("lobby", options, context);
  return connect(roomId, sessionId, context);
}
export async function joinRoom(roomId: string, options: Record<string, unknown>, context = home): Promise<TestSeat> {
  const { sessionId } = await matchMaker.joinById(roomId, options, context);
  return connect(roomId, sessionId, context);
}
/** Powrót tokenem, jak robi to SDK po zerwaniu połączenia albo restarcie serwera. */
export async function comeBack(seat: TestSeat, reconnectionToken = seat.client.reconnectionToken, context = home): Promise<TestSeat> {
  const { sessionId } = await matchMaker.reconnect(seat.roomId, { reconnectionToken });
  return connect(seat.roomId, sessionId, context, reconnectionToken);
}
export const send = (seat: TestSeat, type: string, payload: unknown = {}) => void seat.socket.emit("message", getMessageBytes.raw(Protocol.ROOM_DATA, type, payload));
export const view = (seat: TestSeat) => seat.views.at(-1)!;
