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
        # A tapered cue resting on the long rail, clear of the play area.
        for a,b,r,t,col in [(-34,-33,.38,.37,ink),(-33,-19,.37,.31,wine),
                            (-19,-18,.31,.3,gold),(-18,27,.3,.16,'efc88e'),(27,28,.16,.16,cream),(28,28.32,.16,.16,teal)]:
            rod((-22,a,20.66),(-22,b,20.66),r,col,12,t)

    def billiard(i,c):
        rows=[]
        for j in range(15):
            a=(j/14-.5)*3.1
            col=cream if i>=7 and (j<6 or j>9) else c
            rows.append((.81*sin(a),.81*cos(a),col))
        turn(0,0,rows,20)
        if i:
            turn(0,0,[(.753,.296,cream),(.794,.19,cream),(.816,.052,cream)],14)
            for j in range(i%3+1):
                u=.09*(j-.5*(i%3))
                box(u,0,.818,.044,.24,.013,ink)

    def arcade():
        profile(0,0,[(.25,10,10,1,ink),(2,10.5,10.5,1,gold),(21,10,9,1,wine),
                     (22,11,13,1,ink),(24,11,13,1,teal)])
        box(0,-5,24,21,9,24,ink)
        shell(0,0,35,[(0,20,20,1,wood),(1,19,19,1,brass),(2,18,18,1,ink)])
        shell(0,-10,48,[(0,22,6,1,ink),(15,22,6,1,velvet),(15.41,20,4.6,1,teal)])
        # Recessed CRT, gasket, illuminated push buttons and speaker grille.
        shell(0,2,35,[(-.06,18,18,1,ink),(.34,17.85,17.85,.91,'486062'),
                      (.41,17,17,.85,'252138'),(.09,16,16,.77,ink)])
        for k in (-1,1):
            box(k*9.65,1.06,25.3,.34,1.17,19.44,gold)
            for i in range(6):
                box(k*(3.47+i*.78),5.47,45.91,.38,.18,.62,ink)
        turn(-5,8,[(24,2.13,ink),(24.22,2.07,brass),(24.34,1.8,ink),
                  (24.59,1.27,teal),(24.82,.81,ink),(25,.56,ink)],20)
        rod((-5,8,25),(-5,8,28),.39,brass,14)
        ball(-5,8,28,1.36,1.36,1.36,velvet,20)
        for i,col in enumerate([velvet,gold,'49dfdb']):
            turn(1.6+3*i,8+.39*i,[(24,1.41,ink),(24.19,1.39,ink),(24.25,1.22,brass),
                (24.3,1.1,ink),(24.68,1.03,col),(24.86,.9,col),(24.9,.67,col)],18)
        shell(0,9.8,12,[(0,8,9,.56,ink),(.46,7.9,8.9,.52,brass),(.62,7.42,8.4,.48,ink)])
        for x in (-1.65,1.65):
            box(x,10.48,12,1.9,.52,3.64,velvet)
            box(x,10.79,13,.49,.15,2.17,ink)
            box(x,10.48,9,2.15,.46,1.72,'484251')

    def low_table():
        for x in (-24,24):
            for y in (-8,8):turn(x,y,[(.24,1.46,brass),(10,1.1,wood)],10)
        profile(0,0,[(9,29,11,4,wood),(10,30,12,4,gold),(11,30,12,4,oak),
                     (11.07,27,9,3,wood)])
        for j,c in enumerate([wine,teal,brass]):
            box(13+j*.58,0,11.08+j*1.22,9,12,1.22,c)
            box(13+j*.58,6,11.26+j*1.22,8.42,.14,.85,cream)
        for x in (-18,-8):
            suite.porcelain(x,1,11.08)

    return SimpleNamespace(**locals())
