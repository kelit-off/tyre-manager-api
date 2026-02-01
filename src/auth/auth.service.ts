import { Injectable } from '@nestjs/common';
import { RegisterBodyDto } from './dto/request/register';
import * as bcrypt from 'bcrypt'
import { PrismaModule } from 'src/prisma/prisma.module';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from 'src/prisma/prisma.service';
import { email } from 'zod/v4/core/regexes';

@Injectable()
export class AuthService {
    constructor(
        private prisma: PrismaService,
        private jwt: JwtService
    ) {}

    async register(dto: RegisterBodyDto) {
        const hash = await bcrypt.hash(dto.password, 10)

        const user = await this.prisma.user.create({
            data: {
                email: dto.email,
                firstName: dto.firstName,
                lastName: dto.lastName,
                password: hash
            },
        })

        const payload = {sub: user.id, email: user.email, name: user.firstName+" "+user.lastName}
        return this.jwt.sign(payload)
    }
}
