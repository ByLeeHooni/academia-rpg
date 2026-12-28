"""Social club, first floor. Coordinates in 40 mm increments, +Y faces the room."""
from math import cos, sin, pi, tau
from pathlib import Path
from struct import iter_unpack
from types import SimpleNamespace


def social_club(box,face,models,suite):
    rod,ball,profile,shell,turn=models.rod,models.ball,models.profile,models.shell,suite.turned
    ink,wood,oak,brass,gold='171323','4a1e26','9a4832','bb713b','ffda86'
    velvet,wine,piping,teal,cream='bd2952','6b1239','fc936e','15575d','fff0c1'

    def leaf():
        data=Path(__file__).with_name('salon-door.stl').read_bytes()
        for nx,ny,nz,*v in iter_unpack('<12f2x',data[84:]):
            face([(v[i]/40,v[i+2]/40,29.95+v[i+1]/40) for i in (0,3,6)],
                 wood,.73+.22*abs(nz)+.12*ny-.09*nx)
        for k in (-1,1):
            for j in range(48):
                def arc(i,r,d):
                    a=i*pi/24
                    return (r*cos(a),k*d,43.5+r*sin(a))
                for r,R,d,D,c in [(6.46,6.95,.82,1.13,gold),(6.95,7.63,1.13,.92,brass),
                                   (7.63,8,.92,.82,gold)]:
                    face([arc(j,r,d),arc(j+1,r,d),arc(j+1,R,D),arc(j,R,D)],c,.83+.16*sin(j*pi/24))
            for x in (-13.6,13.6):box(x,k*.94,2,.54,.3,55,gold)
            for z in (3,24.9,32.7,54,56.6):box(0,k*.93,z,26,.27,.44,brass)
            box(0,.62*k,8.28,23.25,.12,16,teal)
            for x in (-8,0,8):
                face([(x+a,k*.75,16.3+b) for a,b in [(0,-6),(2,0),(0,6),(-2,0)]],gold)

    def divan():
        for x in (-51,51):
            for y in (-9,9):turn(x,y,[(.23,2,brass),(1,2.1,gold),(5,2.71,wood)],10)
        profile(0,0,[(4,56,12,3,ink),(5,58,13,4,brass),(5.5,58,13,4,gold),(10,58,13,4,wine)])
        for x in (-55,55):
            profile(x,0,[(9,4,13,2,wine),(18,4.2,13.4,3,velvet),(19,4,13,3,piping),(20,3.3,12.4,3,velvet)])
            rod((x,13.04,15),(x,13.76,15),1.5,gold,12)
        for i in range(4):
            x=(i-1.5)*25.4
            profile(x,3,[(9.8,12.5,10,2,wine),(12,12.68,10.48,2.55,velvet),
                (12.35,12.68,10.48,2.55,piping),(14,12.3,10,2.46,velvet),(14.63,11.4,9,2,velvet)])
            shell(x,-13,20,[(0,24.7,20,1.5,wood),(1,25.34,21,2,brass),(4,25.34,21,2,velvet),
                (7,25,20,2,velvet),(8.55,22,17,2,wine)])
            for u in (-5,5):
                rod((x+u,-4.56,22),(x+u,-4.06,22),.65,gold,8)

    def carom():
        for x in (-18,18):
            for y in (-34,34):
                turn(x,y,[(.26,3.4,ink),(1.57,3.41,brass),(2,2.8,gold),(8,2,wood),
                          (11,2.84,oak),(12,3,gold),(16,3.3,wood)],10)
        profile(0,0,[(14,21,39,2,wood),(15,22,40,3,gold),(17.6,23,41,3,wood),
                     (18.4,23,41,3,'148065')])
        for k in (-1,1):
            for y in (-19.5,19.5):
                profile(22*k,y,[(18.4,2,18,1,teal),(19.92,2,18,1,oak),(20.21,1.7,17.8,1,brass)])
            profile(0,40*k,[(18.4,20,2,1,teal),(19.92,20,2,1,oak),(20.21,19.7,1.7,1,brass)])
            for y in (-38.9,0,38.9):
                turn(k*21.23,y,[(18.4,2,wood),(20.32,2.15,gold),(20.36,1.79,ink)],14)
            for y in range(-30,31,10):
                if y:box(22*k,y,20.21,.61,.61,.07,cream)
        for i,(x,y,c) in enumerate([(-7,22,cream),(6,-10,ink),(-8,-25,velvet),(13,11,gold),
                                   (-12,-4,'5595ec'),(-4,15,'bd62ce'),(2,-22,cream),(11,-27,brass)]):
            ball(x,y,19.24,.87,.87,.87,c,10)
            ball(x-.23,y-.27,20,.12,.12,.1,cream,5)
        rod((-16,-28,18.86),(11,31,18.86),.42,'e3b075',8)
        rod((11,31,18.86),(13,35.37,18.86),.48,wine,8)

    def arcade():
        profile(0,0,[(.25,10,10,1,ink),(2,10.5,10.5,1,gold),(21,10,9,1,wine),
                     (22,11,13,1,ink),(24,11,13,1,teal)])
        box(0,-5,24,21,9,24,ink)
        shell(0,0,35,[(0,20,20,1,wood),(1,19,19,1,brass),(2,18,18,1,ink)])
        shell(0,-10,48,[(0,22,6,1,ink),(15,22,6,1,velvet),(15.41,20,4.6,1,teal)])
        for i in range(7):
            for j in range(3):
                box(i*2.1-6.3,2.14,39-j*1.64,1.83,.22,1.3,[velvet,gold,'4cfcef'][j])
        box(2,2.14,28,5,.21,.63,cream)
        ball(1,2.33,30,.54,.33,.54,gold)
        rod((-5,8,24),(-5,8,28),.46,brass)
        ball(-5,8,28,1.36,1.36,1.36,velvet)
        for x in (2,5,8):turn(x,8,[(24,1,ink),(24.65,.92,gold)],9)
        box(0,9.8,9,6,1,8,ink)
        for x in (-1.44,1.44):box(x,10.36,12,.47,.17,3,gold)

    def low_table():
        for x in (-24,24):
            for y in (-8,8):turn(x,y,[(.24,1.46,brass),(10,1.1,wood)],10)
        profile(0,0,[(9,29,11,4,wood),(10,30,12,4,gold),(11,30,12,4,oak),
                     (11.07,27,9,3,wood)])
        for j,c in enumerate([wine,teal,brass]):
            box(13+j*.58,0,11.08+j*1.22,9,12,1.22,c)
            box(13+j*.58,6,11.26+j*1.22,8.42,.14,.85,cream)
        for x in (-18,-8):
            turn(x,1,[(11.08,3,brass),(11.32,3.1,cream),(11.48,1.7,cream),
                       (14.7,2.25,cream),(14.83,2,gold),(14.53,1.88,wood)],14)
            rod((x+1.84,1,13),(x+2.81,1,13),.69,cream)

    return SimpleNamespace(**locals())
