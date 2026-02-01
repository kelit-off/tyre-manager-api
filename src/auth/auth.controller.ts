import { Body, Controller, Post, Res } from '@nestjs/common';
import { RegisterBodyDto } from './dto/request/register';
import type { Response } from 'express';
import { ApiCreatedResponse } from '@nestjs/swagger';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}

  // Register Email
  @ApiCreatedResponse({
    description: 'User registration successful',
  })
  @Post('register')
  async register(@Body() dto: RegisterBodyDto, @Res() res: Response) {
    const token = await this.authService.register(dto)

    res.cookie('access_token', token, {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        domain: process.env.APP_ENV == "production" ? "": undefined
    })

    return res.json({success: true,})
  }
}
